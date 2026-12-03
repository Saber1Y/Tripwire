import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { gzipSync } from "node:zlib";
import { isAddress, type PublicClient } from "viem";
import { readAbi } from "./abi.ts";
import type { Config } from "./config.ts";
import type { Store } from "./db.ts";
import { summarise } from "./stats.ts";
import { buildOrderView, type OrderView } from "./timeline.ts";
import type { WatcherStatus } from "./watcher.ts";

export interface ApiDeps {
  readonly config: Config;
  readonly store: Store;
  readonly unichain: PublicClient;
  readonly lasna: PublicClient;
  readonly status: () => readonly WatcherStatus[];
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Bodies smaller than this aren't worth compressing; the gzip header would eat most of the saving. */
const GZIP_MIN_BYTES = 1_024;

/** True when an Accept-Encoding header allows gzip (or "*"), honouring an explicit q=0 refusal. */
export function acceptsGzip(header: string | undefined): boolean {
  for (const part of (header ?? "").split(",")) {
    const [coding = "", ...params] = part.split(";").map((p) => p.trim().toLowerCase());
    if (coding !== "gzip" && coding !== "*") continue;
    const q = params.find((p) => p.startsWith("q="));
    if (q === undefined || Number(q.slice(2)) > 0) return true;
  }
  return false;
}

/**
 * Gzips a JSON body when the client accepts it and it is large enough to matter. The orders list is about 100 KB of
 * repetitive JSON polled every 1.5 s; over a long network path the uncompressed transfer took seconds.
 */
export function encodeBody(json: string, acceptEncoding: string | undefined): { body: Buffer; gzip: boolean } {
  const raw = Buffer.from(json, "utf8");
  if (!acceptsGzip(acceptEncoding) || raw.length < GZIP_MIN_BYTES) return { body: raw, gzip: false };
  return { body: gzipSync(raw), gzip: true };
}

function send(req: IncomingMessage, res: ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v));
  const encoded = encodeBody(json, req.headers["accept-encoding"]);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": encoded.body.length,
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
    vary: "accept-encoding",
    ...(encoded.gzip ? { "content-encoding": "gzip" } : {}),
  });
  res.end(encoded.body);
}

function orderView(deps: ApiDeps, id: number): OrderView | null {
  return buildOrderView(deps.store.eventsForOrder(id), (tx) => deps.store.swapByTx(tx));
}

function allOrders(deps: ApiDeps, owner?: string): OrderView[] {
  return deps.store.orderIds(owner).flatMap((id) => {
    const v = orderView(deps, id);
    return v === null ? [] : [v];
  });
}

async function balances(deps: ApiDeps) {
  const { config, unichain, lasna } = deps;
  const [vaultReserves, vaultDebt, reactiveReserves, reactiveDebt] = await Promise.all([
    unichain.readContract({ address: config.callbackProxy, abi: readAbi, functionName: "reserves", args: [config.vault] }),
    unichain.readContract({ address: config.callbackProxy, abi: readAbi, functionName: "debt", args: [config.vault] }),
    lasna.readContract({ address: config.systemContract, abi: readAbi, functionName: "reserves", args: [config.reactive] }),
    lasna.readContract({ address: config.systemContract, abi: readAbi, functionName: "debt", args: [config.reactive] }),
  ]);
  return {
    vault: { address: config.vault, chain: "unichain", currency: "ETH", reserves: vaultReserves, debt: vaultDebt },
    reactive: {
      address: config.reactive,
      chain: "lasna",
      currency: "lREACT",
      reserves: reactiveReserves,
      debt: reactiveDebt,
    },
  };
}

async function pool(deps: ApiDeps) {
  const [sqrtPriceX96, tick] = await deps.unichain.readContract({
    address: deps.config.stateView,
    abi: readAbi,
    functionName: "getSlot0",
    args: [deps.config.poolId],
  });
  const ratio = Number(sqrtPriceX96) / 2 ** 96;
  return { poolId: deps.config.poolId, sqrtPriceX96, tick, price: ratio * ratio };
}

async function route(deps: ApiDeps, req: IncomingMessage): Promise<unknown> {
  if (req.method !== "GET") throw new HttpError(405, "method not allowed");
  const url = new URL(req.url ?? "/", "http://localhost");
  const path = url.pathname.replace(/\/+$/, "");

  if (path === "/api/health") {
    return { pollMs: deps.config.pollMs, chains: deps.status(), contracts: deployment(deps.config) };
  }
  if (path === "/api/orders") {
    const owner = url.searchParams.get("owner") ?? undefined;
    if (owner !== undefined && !isAddress(owner)) throw new HttpError(400, "owner must be an address");
    return allOrders(deps, owner);
  }
  const match = /^\/api\/orders\/(\d+)$/.exec(path);
  if (match !== null) {
    const view = orderView(deps, Number(match[1]));
    if (view === null) throw new HttpError(404, "order not found");
    return view;
  }
  if (path === "/api/latency") {
    const attempts = allOrders(deps).flatMap((o) => o.attempts);
    return { pollMs: deps.config.pollMs, ...summarise(attempts) };
  }
  if (path === "/api/swaps") {
    const limit = Number(url.searchParams.get("limit") ?? "200");
    if (!Number.isInteger(limit) || limit < 1 || limit > 2000) throw new HttpError(400, "limit must be 1-2000");
    return deps.store.recentSwaps(limit).map((e) => ({
      tx: e.tx,
      block: e.block,
      blockTs: e.blockTs,
      sqrtPriceX96: e.args["sqrtPriceX96"],
      tick: e.args["tick"],
      amount0: e.args["amount0"],
      amount1: e.args["amount1"],
    }));
  }
  if (path === "/api/activity") {
    const limit = Number(url.searchParams.get("limit") ?? "50");
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new HttpError(400, "limit must be 1-500");
    return deps.store.recentActivity(limit).map((e) => ({
      chain: e.chain,
      name: e.name,
      orderId: e.orderId,
      tx: e.tx,
      block: e.block,
      blockTs: e.blockTs,
      args: e.args,
    }));
  }
  if (path === "/api/balances") return balances(deps);
  if (path === "/api/pool") return pool(deps);
  throw new HttpError(404, "not found");
}

function deployment(config: Config) {
  return {
    vault: config.vault,
    reactive: config.reactive,
    poolId: config.poolId,
    unichainChainId: config.unichain.chainId,
    lasnaChainId: config.lasna.chainId,
  };
}

export function startApi(deps: ApiDeps): Server {
  const server = createServer((req, res) => {
    route(deps, req).then(
      (body) => send(req, res, 200, body),
      (err: unknown) => {
        if (err instanceof HttpError) return send(req, res, err.status, { error: err.message });
        console.error("[api]", err);
        send(req, res, 500, { error: "internal error" });
      },
    );
  });
  server.listen(deps.config.port, () => console.log(`[api] listening on http://localhost:${deps.config.port}`));
  return server;
}

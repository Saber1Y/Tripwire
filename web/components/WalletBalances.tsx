"use client";

import { formatUnits, parseEther } from "viem";
import { useConnection } from "wagmi";
import { appChain } from "@/lib/chains";
import { tokenLabel } from "@/lib/contracts";
import type { OrderView, PoolState } from "@/lib/indexer";
import { useWalletBalances } from "@/lib/useWalletBalances";
import { useOpenWalletPicker } from "./WalletPickerProvider";
import { Panel, cx, shortHash } from "./ui";

/** Below this a couple of transactions can still fail for gas, so it is worth a warning. */
const LOW_GAS = parseEther("0.0002");

/** Plain digits for everyday amounts; compact ("1.02B") once a figure would no longer fit the column. */
const fmtNumber = (v: number, digits = 4) =>
  v >= 1e6
    ? v.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 })
    : v.toLocaleString("en-US", { maximumFractionDigits: digits });

const fmt = (n: bigint, digits = 4) => fmtNumber(Number(formatUnits(n, 18)), digits);

function Row({
  symbol,
  note,
  wallet,
  locked,
  digits,
  warn = false,
}: {
  symbol: string;
  note: string;
  wallet: bigint | undefined;
  locked?: bigint;
  digits?: number;
  warn?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <div className="min-w-0">
        <span className="font-mono text-sm text-ink">{symbol}</span>
        <span className="ml-2 text-xs text-ink-3">{note}</span>
      </div>
      <div className="text-right">
        <span className={cx("font-mono text-sm tabular-nums", warn ? "text-pending" : "text-ink")}>
          {wallet === undefined ? <span className="text-ink-3">…</span> : fmt(wallet, digits)}
        </span>
        {locked !== undefined && locked > 0n && (
          <p className="font-mono text-[11px] tabular-nums text-ink-3">+{fmt(locked)} in open orders</p>
        )}
      </div>
    </div>
  );
}

/**
 * What the connected wallet holds, always in view next to the order ticket: both demo tokens, the gas balance, and
 * what is escrowed in the vault by open orders (which the wallet balance alone would hide).
 */
export function WalletBalances({ orders, pool }: { orders: OrderView[]; pool: PoolState | undefined }) {
  const connection = useConnection();
  const owner = connection.status === "connected" ? connection.address : undefined;
  const openPicker = useOpenWalletPicker();
  const b = useWalletBalances(owner);

  if (owner === undefined) {
    return (
      <Panel title="Your wallet">
        <p className="text-sm text-ink-2">
          <button
            type="button"
            onClick={openPicker}
            className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
          >
            Connect a wallet
          </button>{" "}
          to see your {tokenLabel[0]}, {tokenLabel[1]} and gas balances here.
        </p>
      </Panel>
    );
  }

  const mineOpen = orders.filter((o) => o.owner === owner.toLowerCase() && o.status === "open");
  const locked = (zeroForOne: boolean) =>
    mineOpen.filter((o) => o.zeroForOne === zeroForOne).reduce((sum, o) => sum + BigInt(o.amountIn), 0n);
  const locked0 = locked(true);
  const locked1 = locked(false);

  const wrongChain = connection.chainId !== appChain.id;
  const noTokens = b.token0 === 0n && b.token1 === 0n && locked0 === 0n && locked1 === 0n;
  const lowGas = b.eth !== undefined && b.eth < LOW_GAS;

  // Everything the wallet controls, valued in TKN1 at the pool's current price, so the two balances add up to one number.
  const worth =
    pool === undefined || b.token0 === undefined || b.token1 === undefined
      ? undefined
      : Number(formatUnits(b.token0 + locked0, 18)) * pool.price + Number(formatUnits(b.token1 + locked1, 18));

  return (
    <Panel
      title="Your wallet"
      aside={<span className="font-mono text-[11px] text-ink-3">{shortHash(owner, 6, 4)}</span>}
    >
      <div className="divide-y divide-line" aria-live="polite">
        <Row symbol={tokenLabel[0]} note="demo token" wallet={b.token0} locked={locked0} />
        <Row symbol={tokenLabel[1]} note="demo token" wallet={b.token1} locked={locked1} />
        <Row symbol="ETH" note="gas on Unichain" wallet={b.eth} digits={5} warn={lowGas} />
      </div>

      {worth !== undefined && !noTokens && (
        <p className="mt-2 font-mono text-[11px] text-ink-3">
          ≈ {fmtNumber(worth, 2)} {tokenLabel[1]} total at the current price
        </p>
      )}

      {wrongChain ? (
        <p className="mt-3 text-sm text-pending">These are your Unichain Sepolia balances. Switch your wallet to that network to trade.</p>
      ) : b.error ? (
        <p className="mt-3 text-sm text-bad">Couldn&apos;t read balances from Unichain Sepolia. Retrying…</p>
      ) : lowGas ? (
        <p className="mt-3 text-sm text-pending">
          Low on gas. Get Unichain Sepolia ETH from{" "}
          <a
            href="https://faucet.quicknode.com/unichain/sepolia"
            target="_blank"
            rel="noreferrer"
            className="underline decoration-line-strong underline-offset-4 hover:text-ink"
          >
            a faucet
          </a>
          .
        </p>
      ) : noTokens ? (
        <p className="mt-3 text-sm text-ink-2">No test tokens yet. Use “Mint test tokens” in the sandbox below to get 100 of each.</p>
      ) : null}
    </Panel>
  );
}

"use client";

import { useEffect, useState } from "react";
import { rejectReasons, retireReasons } from "../../indexer/src/abi.ts";
import { explorer } from "@/lib/chains";
import { useActivity, type ActivityEvent } from "@/lib/indexer";
import { ago, dayKey, dayLabel, fullDateTime, timeOfDay } from "@/lib/time";
import type { Tone } from "@/lib/orderStatus";
import { cx, shortHash, toneDot } from "./ui";

function describe(e: ActivityEvent): { label: string; tone: Tone } {
  const reason = (list: readonly string[]) => list[Number(e.args["reason"])] ?? String(e.args["reason"]);
  switch (e.name) {
    case "OrderCreated":
      return { label: "Order placed", tone: "muted" };
    case "OrderArmed":
      return { label: "Armed by Reactive", tone: "wire" };
    case "OrderTriggered":
      return { label: `Fired, attempt ${String(e.args["attempt"])}`, tone: "pending" };
    case "OrderRearmed":
      return { label: "Re-armed", tone: "wire" };
    case "OrderExecuted":
      return { label: "Executed", tone: "good" };
    case "OrderRejected":
      return { label: `Refused: ${reason(rejectReasons)}`, tone: "bad" };
    case "CallbackFailure":
      return { label: "Callback failed", tone: "bad" };
    case "OrderCancelled":
      return { label: "Cancelled", tone: "muted" };
    case "OrderRetired":
      return { label: `Retired: ${reason(retireReasons)}`, tone: "muted" };
    default:
      return { label: e.name, tone: "muted" };
  }
}

export function ActivityFeed() {
  const activity = useActivity();
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 15_000);
    return () => clearInterval(id);
  }, []);

  if (activity.isError) return <p className="p-4 text-sm text-bad">The indexer is offline, so activity can&apos;t load.</p>;
  if (activity.isPending) {
    return (
      <ul className="grid gap-px p-4" aria-busy>
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="h-9 animate-pulse rounded bg-raised/60" />
        ))}
      </ul>
    );
  }
  if (activity.data.length === 0) {
    return <p className="p-4 text-sm text-ink-3">Nothing has happened yet. Arm an order and every step shows up here.</p>;
  }

  // The indexer returns events in causal order, newest first. Lasna's clock runs about a second behind Unichain's, so a
  // reaction can carry an earlier stamp than the event that caused it; shown times are clamped so they never run
  // backwards down the list. The tooltip keeps each block's own timestamp.
  const shown: { e: ActivityEvent; ts: number }[] = [];
  let floor = 0;
  for (const e of [...activity.data].reverse()) {
    floor = Math.max(floor, e.blockTs);
    shown.unshift({ e, ts: floor });
  }

  // Grouped under a heading per calendar day in the viewer's timezone.
  const days: { key: string; label: string; events: { e: ActivityEvent; ts: number }[] }[] = [];
  for (const item of shown) {
    const key = dayKey(item.ts);
    const last = days.at(-1);
    if (last?.key === key) last.events.push(item);
    else days.push({ key, label: dayLabel(item.ts, now), events: [item] });
  }

  return (
    <div aria-label="Activity on both chains, newest first">
      <div
        aria-hidden
        className="hidden grid-cols-[64px_80px_minmax(0,1fr)_auto] gap-x-4 border-b border-line px-4 py-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-3 sm:grid"
      >
        <span>Time</span>
        <span>Chain</span>
        <span>Event</span>
        <span>Transaction</span>
      </div>
      {days.map((day) => (
        <section key={day.key} aria-label={day.label}>
          <h3 className="sticky top-12 z-10 border-b border-line bg-bg/95 px-4 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-2 backdrop-blur-sm">
            {day.label}
            <span className="ml-2 text-ink-3">{day.events.length} {day.events.length === 1 ? "event" : "events"}</span>
          </h3>
          <ol>
            {day.events.map(({ e, ts }) => {
              const d = describe(e);
              return (
                <li
                  key={`${e.chain}-${e.tx}-${e.name}-${e.orderId}`}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 border-b border-line px-4 py-2.5 text-sm sm:grid-cols-[64px_80px_minmax(0,1fr)_auto] sm:gap-x-4"
                >
                  <time
                    dateTime={new Date(e.blockTs * 1000).toISOString()}
                    title={`${e.chain === "lasna" ? "Lasna" : "Unichain"} block time ${fullDateTime(e.blockTs)} · ${ago(now - e.blockTs)}`}
                    className="font-mono text-xs text-ink-2 tabular-nums"
                  >
                    {timeOfDay(ts)}
                  </time>
                  <span className="hidden font-mono text-xs text-ink-3 sm:inline">{e.chain === "lasna" ? "Lasna" : "Unichain"}</span>
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden className={cx("size-1.5 shrink-0 rounded-full", toneDot[d.tone])} />
                    <span className="truncate text-ink">{d.label}</span>
                    {e.orderId !== null && <span className="font-mono text-xs text-ink-3">#{e.orderId}</span>}
                  </span>
                  <a
                    href={explorer[e.chain]("tx", e.tx)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink"
                  >
                    {shortHash(e.tx)}
                  </a>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

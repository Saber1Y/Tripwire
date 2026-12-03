"use client";

import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { cx } from "./ui";

/**
 * Refetches everything on the page at once: indexer data and wallet balances. Data already refreshes every 1.5 s, so
 * this is mostly reassurance, and the "updated" age shows that the page is live without pressing it.
 */
export function RefreshButton({ updatedAt }: { updatedAt: number }) {
  const queryClient = useQueryClient();
  const fetching = useIsFetching() > 0;
  const [spinning, setSpinning] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(id);
  }, []);

  async function refresh() {
    setSpinning(true);
    try {
      await queryClient.refetchQueries({ type: "active" });
    } finally {
      setSpinning(false);
    }
  }

  const age = updatedAt === 0 ? null : Math.max(0, Math.round((now - updatedAt) / 1000));

  return (
    <button
      type="button"
      onClick={() => void refresh()}
      disabled={spinning}
      title="Reload orders, prices and balances now"
      className="flex items-center gap-2 rounded-md px-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ink-3 transition-colors hover:bg-raised hover:text-ink disabled:opacity-60"
    >
      <span className="hidden tabular-nums sm:inline" aria-live="off">
        {age === null ? "loading" : age < 3 ? "updated now" : `updated ${age}s ago`}
      </span>
      <ArrowClockwiseIcon
        aria-hidden
        size={14}
        weight="bold"
        className={cx("transition-transform", (spinning || (fetching && age !== null && age > 3)) && "animate-spin")}
      />
      <span className="sr-only">Refresh</span>
    </button>
  );
}

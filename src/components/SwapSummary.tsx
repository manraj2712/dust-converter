"use client";

import { useMemo } from "react";
import { TokenAccount, JupiterToken } from "@/types";

interface SwapSummaryProps {
  accounts: TokenAccount[];
  selectedMints: Set<string>;
  prices: Record<string, number | null>;
  outputToken: JupiterToken | null;
  isSweeping: boolean;
  onSweep: () => void;
}

const FEE_BPS = 10; // 10 basis points = 0.1%

export function SwapSummary({
  accounts,
  selectedMints,
  prices,
  outputToken,
  isSweeping,
  onSweep,
}: SwapSummaryProps) {
  const { totalUsd, feeUsd, noPriceCount } = useMemo(() => {
    let total = 0;
    let noPriceCount = 0;
    for (const acc of accounts) {
      if (!selectedMints.has(acc.mint)) continue;
      const price = prices[acc.mint];
      if (price == null) {
        noPriceCount++;
        continue;
      }
      total += acc.balance * price;
    }
    const fee = total * (FEE_BPS / 10000);
    return { totalUsd: total, feeUsd: fee, noPriceCount };
  }, [accounts, selectedMints, prices]);

  const estimatedOut = totalUsd - feeUsd;
  const canSweep = selectedMints.size > 0 && outputToken !== null && !isSweeping;

  function formatUsd(v: number) {
    if (v < 0.0001) return "<$0.0001";
    return `$${v.toFixed(4)}`;
  }

  return (
    <div className="p-5 flex flex-col gap-4 flex-1">
      <div className="text-xs text-slate-400 uppercase tracking-widest">Swap Summary</div>

      {/* Stats */}
      <div className="flex flex-col gap-2">
        <div className="flex justify-between text-sm">
          <span className="text-slate-400">Tokens selected</span>
          <span className="text-slate-100 font-medium">{selectedMints.size}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-400">Total input value</span>
          <span className="text-slate-100 font-medium">
            {totalUsd > 0 ? formatUsd(totalUsd) : "—"}
          </span>
        </div>

        <div className="my-1 border-t border-[#1e1e3a]" />

        <div className="flex justify-between text-sm">
          <span className="text-slate-400">Protocol fee ({FEE_BPS} bps)</span>
          <span className="text-rose-400">
            {feeUsd > 0 ? `−${formatUsd(feeUsd)}` : "—"}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-slate-400">Jupiter routing</span>
          <span className="text-slate-500">Auto</span>
        </div>

        <div className="my-1 border-t border-[#1e1e3a]" />

        <div className="flex justify-between items-baseline">
          <span className="text-indigo-400 font-semibold text-sm">You receive ~</span>
          <span className="text-emerald-400 font-bold text-lg">
            {outputToken && estimatedOut > 0
              ? `${formatUsd(estimatedOut)} ${outputToken.symbol}`
              : "—"}
          </span>
        </div>
      </div>

      {/* Warnings */}
      {noPriceCount > 0 && (
        <div className="flex gap-2 items-start bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 text-xs text-amber-400">
          <span className="mt-0.5">⚠</span>
          <span>
            {noPriceCount} token{noPriceCount > 1 ? "s" : ""} have no price — will be swapped but
            not shown in total
          </span>
        </div>
      )}

      {/* Single tx badge */}
      <div className="flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 rounded-lg px-3 py-2 text-xs text-indigo-400">
        <span>✨</span>
        <span>All swaps combined into 1 transaction</span>
      </div>

      {/* Sweep button */}
      <div className="flex flex-col gap-1 mt-auto">
        <button
          onClick={onSweep}
          disabled={!canSweep}
          className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:from-slate-700 disabled:to-slate-700 disabled:cursor-not-allowed text-white font-bold rounded-xl py-3 text-sm transition-all"
        >
          {isSweeping ? "Sweeping..." : "Sweep Dust ✨"}
        </button>
        <p className="text-center text-xs text-slate-600">
          You&apos;ll sign 1 transaction &bull; Fees are estimated
        </p>
      </div>
    </div>
  );
}

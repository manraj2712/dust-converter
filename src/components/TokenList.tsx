"use client";

import { useMemo } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { TokenAccount } from "@/types";

const TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

interface TokenListProps {
  accounts: TokenAccount[];
  prices: Record<string, number | null>;
  selectedMints: Set<string>;
  onToggleMint: (mint: string) => void;
  dustThreshold: number;
  onDustThresholdChange: (value: number) => void;
  loading: boolean;
}

function TokenLogo({ logoURI, symbol }: { logoURI?: string; symbol: string }) {
  const colors = [
    "bg-indigo-500",
    "bg-violet-500",
    "bg-blue-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-rose-500",
    "bg-pink-500",
    "bg-cyan-500",
  ];
  const colorIndex =
    symbol.charCodeAt(0) % colors.length;
  const bg = colors[colorIndex];

  return (
    <div className="relative h-8 w-8 shrink-0">
      {/* Underlay: visible when there is no logo or the image fails to load */}
      <div
        className={`${bg} absolute inset-0 z-0 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white`}
        aria-hidden={!!logoURI}
      >
        {symbol.charAt(0).toUpperCase()}
      </div>
      {logoURI ? (
        <img
          src={logoURI}
          alt={symbol}
          width={32}
          height={32}
          className="absolute inset-0 z-10 h-8 w-8 rounded-full object-cover"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
      ) : null}
    </div>
  );
}

function formatBalance(balance: number): string {
  if (balance >= 1_000_000) return `${(balance / 1_000_000).toFixed(2)}M`;
  if (balance >= 1_000) return `${(balance / 1_000).toFixed(2)}K`;
  if (balance >= 1) return balance.toFixed(4);
  return balance.toPrecision(4);
}

function formatUsd(value: number): string {
  if (value < 0.01) return "<$0.01";
  return `$${value.toFixed(2)}`;
}

export function TokenList({
  accounts,
  prices,
  selectedMints,
  onToggleMint,
  dustThreshold,
  onDustThresholdChange,
  loading,
}: TokenListProps) {
  const { dustAccounts, largerAccounts } = useMemo(() => {
    const dust: TokenAccount[] = [];
    const larger: TokenAccount[] = [];
    for (const acc of accounts) {
      const price = prices[acc.mint] ?? 0;
      const usdValue = acc.balance * price;
      if (usdValue < dustThreshold) {
        dust.push(acc);
      } else {
        larger.push(acc);
      }
    }
    dust.sort((a, b) => {
      const av = a.balance * (prices[a.mint] ?? 0);
      const bv = b.balance * (prices[b.mint] ?? 0);
      return av - bv;
    });
    larger.sort((a, b) => {
      const av = a.balance * (prices[a.mint] ?? 0);
      const bv = b.balance * (prices[b.mint] ?? 0);
      return bv - av;
    });
    return { dustAccounts: dust, largerAccounts: larger };
  }, [accounts, prices, dustThreshold]);

  function handleSelectAllDust() {
    for (const acc of dustAccounts) {
      if (!selectedMints.has(acc.mint)) onToggleMint(acc.mint);
    }
  }

  function handleDeselectAll() {
    for (const acc of accounts) {
      if (selectedMints.has(acc.mint)) onToggleMint(acc.mint);
    }
  }

  if (loading) return null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-[#1e1e3a] shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-slate-100 font-semibold text-sm">Your Tokens</span>
            <Badge variant="secondary" className="text-xs bg-[#1e1e3a] text-slate-400 border-0">
              {accounts.length}
            </Badge>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSelectAllDust}
              className="text-xs text-slate-400 hover:text-indigo-400 transition-colors px-2 py-1 rounded bg-[#1e1e3a] hover:bg-[#2a2a4a]"
            >
              Select All Dust
            </button>
            <button
              onClick={handleDeselectAll}
              className="text-xs text-slate-400 hover:text-slate-200 transition-colors px-2 py-1 rounded bg-[#1e1e3a] hover:bg-[#2a2a4a]"
            >
              Deselect All
            </button>
          </div>
        </div>

        {/* Dust threshold slider */}
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">Dust threshold:</span>
          <div className="flex-1">
            <Slider
              min={0.1}
              max={10}
              step={0.1}
              value={[dustThreshold]}
              onValueChange={(v) => {
                const val = Array.isArray(v) ? v[0] : v;
                if (typeof val === "number") onDustThresholdChange(val);
              }}
            />
          </div>
          <span className="text-xs text-indigo-400 font-semibold whitespace-nowrap w-10 text-right">
            ${dustThreshold.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Token list */}
      <div className="flex-1 overflow-y-auto p-3">
        {accounts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 text-slate-500 text-sm gap-2">
            <span className="text-2xl">🪹</span>
            <span>No tokens found</span>
          </div>
        ) : (
          <>
            {dustAccounts.length > 0 && (
              <div className="mb-1">
                <div className="text-xs text-slate-500 uppercase tracking-widest px-1 pb-1">
                  Dust
                </div>
                {dustAccounts.map((acc) => (
                  <TokenRow
                    key={acc.mint}
                    account={acc}
                    price={prices[acc.mint] ?? null}
                    checked={selectedMints.has(acc.mint)}
                    onToggle={() => onToggleMint(acc.mint)}
                    isDust
                  />
                ))}
              </div>
            )}

            {largerAccounts.length > 0 && (
              <div>
                <div className="text-xs text-slate-500 uppercase tracking-widest px-1 pb-1 pt-2">
                  Larger balances
                </div>
                {largerAccounts.map((acc) => (
                  <TokenRow
                    key={acc.mint}
                    account={acc}
                    price={prices[acc.mint] ?? null}
                    checked={selectedMints.has(acc.mint)}
                    onToggle={() => onToggleMint(acc.mint)}
                    isDust={false}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function TokenRow({
  account,
  price,
  checked,
  onToggle,
  isDust,
}: {
  account: TokenAccount;
  price: number | null;
  checked: boolean;
  onToggle: () => void;
  isDust: boolean;
}) {
  const usdValue = price !== null ? account.balance * price : null;
  const isSpl = account.programId === TOKEN_PROGRAM_ID;

  return (
    <div
      className={`flex items-center gap-3 px-2 py-2 rounded-lg mb-1 cursor-pointer transition-colors ${
        checked
          ? "bg-indigo-500/10 border border-indigo-500/30"
          : "hover:bg-[#1e1e3a] border border-transparent"
      }`}
      onClick={onToggle}
    >
      <Checkbox
        checked={checked}
        onCheckedChange={onToggle}
        className="shrink-0"
        onClick={(e) => e.stopPropagation()}
      />
      <TokenLogo logoURI={account.logoURI} symbol={account.symbol} />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-slate-100 truncate">{account.symbol}</div>
        <div className="text-xs text-slate-500 truncate">{account.name}</div>
      </div>
      <div className="text-right shrink-0">
        <div
          className={`text-sm font-medium ${
            usdValue === null
              ? "text-slate-500"
              : isDust
              ? "text-rose-400"
              : "text-emerald-400"
          }`}
        >
          {usdValue === null ? "N/A" : formatUsd(usdValue)}
        </div>
        <div className="flex items-center gap-1 justify-end">
          <span className="text-xs text-slate-500">{formatBalance(account.balance)}</span>
          <span
            className={`text-[10px] px-1 rounded font-mono ${
              isSpl
                ? "bg-blue-500/20 text-blue-400"
                : "bg-violet-500/20 text-violet-400"
            }`}
          >
            {isSpl ? "SPL" : "T22"}
          </span>
        </div>
      </div>
    </div>
  );
}

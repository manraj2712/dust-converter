"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { JupiterToken } from "@/types";
import { searchTokens } from "@/lib/jupiter";

const POPULAR_TOKENS: JupiterToken[] = [
  {
    address: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    logoURI:
      "https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v/logo.png",
  },
  {
    address: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
    symbol: "USDT",
    name: "Tether USD",
    decimals: 6,
    logoURI:
      "https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB/logo.png",
  },
  {
    address: "So11111111111111111111111111111111111111112",
    symbol: "SOL",
    name: "Wrapped SOL",
    decimals: 9,
    logoURI:
      "https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/So11111111111111111111111111111111111111112/logo.png",
  },
  {
    address: "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn",
    symbol: "JitoSOL",
    name: "Jito Staked SOL",
    decimals: 9,
    logoURI:
      "https://storage.googleapis.com/token-list-us-east1/images/J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn.png",
  },
];

interface TokenSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectToken: (token: JupiterToken) => void;
}

export function TokenSearchModal({
  isOpen,
  onClose,
  onSelectToken,
}: TokenSearchModalProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<JupiterToken[]>(POPULAR_TOKENS);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setResults(POPULAR_TOKENS);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // ESC closes modal
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (isOpen) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const handleSearch = useCallback((q: string) => {
    setQuery(q);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!q.trim()) {
      setResults(POPULAR_TOKENS);
      setSearching(false);
      return;
    }

    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const found = await searchTokens(q.trim());
        setResults(
          found.map((t) => ({
            address: t.address,
            symbol: t.symbol,
            name: t.name,
            decimals: t.decimals,
            logoURI: t.logoURI,
          }))
        );
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
  }, []);

  function handleSelect(token: JupiterToken) {
    onSelectToken(token);
    onClose();
  }

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
      onClick={onClose}
    >
      <div
        className="bg-[#13131f] border border-[#1e1e3a] rounded-2xl w-full max-w-md mx-4 shadow-2xl flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-[#1e1e3a] shrink-0">
          <span className="text-slate-100 font-semibold text-sm">Select token</span>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-200 transition-colors text-lg leading-none"
          >
            ✕
          </button>
        </div>

        {/* Search input */}
        <div className="px-4 py-3 shrink-0">
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search by name or paste mint address..."
            className="w-full bg-[#0f0f1a] border border-[#1e1e3a] rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500 transition-colors"
          />
        </div>

        {/* Results */}
        <div className="overflow-y-auto flex-1 px-2 pb-3">
          {!query && (
            <div className="text-xs text-slate-500 uppercase tracking-widest px-3 pb-2">
              Popular
            </div>
          )}

          {searching && (
            <div className="flex items-center justify-center py-8 text-slate-500 text-sm">
              Searching...
            </div>
          )}

          {!searching && results.length === 0 && (
            <div className="flex items-center justify-center py-8 text-slate-500 text-sm">
              No tokens found
            </div>
          )}

          {!searching &&
            results.map((token) => (
              <button
                key={token.address}
                onClick={() => handleSelect(token)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-[#1e1e3a] transition-colors text-left"
              >
                {token.logoURI ? (
                  <img
                    src={token.logoURI}
                    alt={token.symbol}
                    width={32}
                    height={32}
                    className="w-8 h-8 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                    {token.symbol.charAt(0)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-100">{token.symbol}</div>
                  <div className="text-xs text-slate-500 truncate">{token.name}</div>
                </div>
                <div className="text-xs text-slate-600 font-mono truncate max-w-[80px]">
                  {token.address.slice(0, 4)}...{token.address.slice(-4)}
                </div>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}

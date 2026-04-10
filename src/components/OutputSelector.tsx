"use client";

import { useState } from "react";
import { JupiterToken } from "@/types";
import { TokenSearchModal } from "@/components/TokenSearchModal";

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

interface OutputSelectorProps {
  selectedToken: JupiterToken | null;
  onSelectToken: (token: JupiterToken) => void;
}

export function OutputSelector({ selectedToken, onSelectToken }: OutputSelectorProps) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="p-5 flex flex-col gap-4">
      <div className="text-xs text-slate-400 uppercase tracking-widest">Convert all dust to</div>

      {/* Selected token button */}
      <button
        onClick={() => setModalOpen(true)}
        className="w-full flex items-center gap-3 bg-[#0f0f1a] border border-[#1e1e3a] hover:border-indigo-500/50 rounded-xl px-4 py-3 transition-colors text-left"
      >
        {selectedToken ? (
          <>
            {selectedToken.logoURI ? (
              <img
                src={selectedToken.logoURI}
                alt={selectedToken.symbol}
                width={32}
                height={32}
                className="w-8 h-8 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                {selectedToken.symbol.charAt(0)}
              </div>
            )}
            <div className="flex-1">
              <div className="text-sm font-bold text-slate-100">{selectedToken.symbol}</div>
              <div className="text-xs text-slate-500">{selectedToken.name}</div>
            </div>
          </>
        ) : (
          <span className="text-sm text-slate-500 flex-1">Select a token ▾</span>
        )}
        <span className="text-slate-500 text-xs">▾</span>
      </button>

      {/* Popular tokens quick-select */}
      <div>
        <div className="text-xs text-slate-500 mb-2">Popular</div>
        <div className="flex gap-2 flex-wrap">
          {POPULAR_TOKENS.map((token) => (
            <button
              key={token.address}
              onClick={() => onSelectToken(token)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${
                selectedToken?.address === token.address
                  ? "bg-indigo-500/20 border-indigo-500/60 text-indigo-300"
                  : "bg-[#0f0f1a] border-[#1e1e3a] text-slate-400 hover:border-indigo-500/30 hover:text-slate-200"
              }`}
            >
              {token.logoURI && (
                <img
                  src={token.logoURI}
                  alt={token.symbol}
                  width={16}
                  height={16}
                  className="w-4 h-4 rounded-full"
                />
              )}
              {token.symbol}
            </button>
          ))}
        </div>
      </div>

      {/* Search hint */}
      <button
        onClick={() => setModalOpen(true)}
        className="w-full flex items-center gap-2 bg-[#0f0f1a] border border-[#1e1e3a] rounded-lg px-3 py-2 text-sm text-slate-500 hover:border-indigo-500/30 transition-colors text-left"
      >
        <span>🔍</span>
        <span>Search or paste token address...</span>
      </button>

      <TokenSearchModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSelectToken={(token) => {
          onSelectToken(token);
          setModalOpen(false);
        }}
      />
    </div>
  );
}

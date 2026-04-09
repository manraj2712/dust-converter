"use client";

import { useState, useEffect, useCallback } from "react";
import { Connection, PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import { useWallet } from "@solana/wallet-adapter-react";
import { TokenAccount, JupiterToken } from "@/types";

const RPC_ENDPOINT = "https://api.mainnet-beta.solana.com";
const connection = new Connection(RPC_ENDPOINT, "confirmed");

const TOKEN_PROGRAM_ID_STR = TOKEN_PROGRAM_ID.toBase58();
const TOKEN_2022_PROGRAM_ID_STR = TOKEN_2022_PROGRAM_ID.toBase58();

interface ParsedTokenAccountInfo {
  mint: string;
  tokenAmount: {
    amount: string;
    decimals: number;
    uiAmount: number | null;
  };
  state: string;
}

interface UseTokenAccountsResult {
  accounts: TokenAccount[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useTokenAccounts(
  tokenMap: Map<string, JupiterToken> | null
): UseTokenAccountsResult {
  const { publicKey } = useWallet();
  const [accounts, setAccounts] = useState<TokenAccount[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchTrigger, setFetchTrigger] = useState<number>(0);

  const refetch = useCallback(() => {
    setFetchTrigger((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!publicKey || !tokenMap) {
      setAccounts([]);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      connection.getParsedTokenAccountsByOwner(publicKey, {
        programId: TOKEN_PROGRAM_ID,
      }),
      connection.getParsedTokenAccountsByOwner(publicKey, {
        programId: TOKEN_2022_PROGRAM_ID,
      }),
    ])
      .then(([splResult, spl2022Result]) => {
        if (cancelled) return;

        const allAccounts = [
          ...splResult.value.map((item) => ({
            item,
            programIdStr: TOKEN_PROGRAM_ID_STR,
          })),
          ...spl2022Result.value.map((item) => ({
            item,
            programIdStr: TOKEN_2022_PROGRAM_ID_STR,
          })),
        ];

        const parsed: TokenAccount[] = [];

        for (const { item, programIdStr } of allAccounts) {
          const info = item.account.data.parsed?.info;
          if (!info?.mint || !info?.tokenAmount) continue;
          const { mint, tokenAmount, state } = info as ParsedTokenAccountInfo;

          // Only initialized accounts
          if (state !== "initialized") continue;

          // Raw amount as bigint from the amount string (uiAmountString is unreliable)
          const rawAmount = BigInt(tokenAmount.amount);

          // Skip zero-balance accounts
          if (rawAmount === 0n) continue;

          // Only mints present in the Jupiter token list
          const tokenMeta = tokenMap.get(mint);
          if (!tokenMeta) continue;

          const decimals = tokenAmount.decimals;
          const balance = Number(rawAmount) / Math.pow(10, decimals);

          parsed.push({
            mint,
            symbol: tokenMeta.symbol,
            name: tokenMeta.name,
            logoURI: tokenMeta.logoURI,
            balance,
            rawAmount,
            decimals,
            programId: programIdStr,
            tokenAccount: item.pubkey.toBase58(),
          });
        }

        setAccounts(parsed);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  // fetchTrigger is intentionally included so refetch() re-runs the effect
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicKey, tokenMap, fetchTrigger]);

  return { accounts, loading, error, refetch };
}

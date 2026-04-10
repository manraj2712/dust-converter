"use client";

import { useState, useEffect } from "react";
import { JupiterToken } from "@/types";

/** Solana (dzap chain id for this token registry) */
const DZAP_SOLANA_CHAIN_ID = 7565164;
const DZAP_TOKENS_API = `https://api.dzap.io/v1/token/tokens?chainId=${DZAP_SOLANA_CHAIN_ID}`;

// Module-level cache so the list is fetched only once per page load
let cachedTokenMap: Map<string, JupiterToken> | null = null;
let fetchPromise: Promise<Map<string, JupiterToken>> | null = null;

interface DzapTokenEntry {
  contract?: string;
  chainId?: number;
  decimals?: number;
  name?: string;
  symbol?: string;
  logo?: string;
  verified?: boolean;
}

function normalizeLogo(logo: string | undefined): string | undefined {
  if (!logo) return undefined;
  const t = logo.trim();
  return t.length > 0 ? t : undefined;
}

async function fetchTokenList(): Promise<Map<string, JupiterToken>> {
  if (cachedTokenMap) return cachedTokenMap;
  if (!fetchPromise) {
    fetchPromise = fetch(DZAP_TOKENS_API)
      .then((res) => {
        if (!res.ok) {
          throw new Error(
            `Failed to fetch dzap token list: ${res.status} (${res.url})`
          );
        }
        return res.json() as Promise<Record<string, DzapTokenEntry>>;
      })
      .then((data) => {
        const map = new Map<string, JupiterToken>();

        for (const [key, t] of Object.entries(data)) {
          const mint = (t.contract ?? key).trim();
          if (!mint || !t.symbol || !t.name) continue;

          map.set(mint, {
            address: mint,
            symbol: t.symbol,
            name: t.name,
            decimals: t.decimals ?? 0,
            logoURI: normalizeLogo(t.logo),
          });
        }

        cachedTokenMap = map;
        return map;
      })
      .catch((err) => {
        fetchPromise = null; // allow retry on next call
        throw err;
      });
  }
  return fetchPromise;
}

interface UseJupiterTokenListResult {
  tokenMap: Map<string, JupiterToken> | null;
  loading: boolean;
  error: string | null;
}

export function useJupiterTokenList(): UseJupiterTokenListResult {
  const [tokenMap, setTokenMap] = useState<Map<string, JupiterToken> | null>(
    cachedTokenMap
  );
  const [loading, setLoading] = useState<boolean>(cachedTokenMap === null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cachedTokenMap) return;

    let cancelled = false;

    fetchTokenList()
      .then((map) => {
        if (!cancelled) {
          setTokenMap(map);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { tokenMap, loading, error };
}

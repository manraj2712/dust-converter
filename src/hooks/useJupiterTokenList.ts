"use client";

import { useState, useEffect } from "react";
import { JupiterToken } from "@/types";

// Module-level cache so the list is fetched only once per page load
let cachedTokenMap: Map<string, JupiterToken> | null = null;
let fetchPromise: Promise<Map<string, JupiterToken>> | null = null;

async function fetchTokenList(): Promise<Map<string, JupiterToken>> {
  if (cachedTokenMap) return cachedTokenMap;
  if (!fetchPromise) {
    fetchPromise = fetch("https://token.jup.ag/strict")
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch Jupiter token list: ${res.status}`);
        return res.json() as Promise<JupiterToken[]>;
      })
      .then((tokens) => {
        const map = new Map<string, JupiterToken>();
        for (const token of tokens) {
          map.set(token.address, token);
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
    // If already cached, nothing to do — state was initialised from cache above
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

"use client";

import { useState, useEffect } from "react";

interface JupiterPriceResponse {
  data: Record<string, { price: number }>;
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

interface FetchPriceChunkResult {
  prices: Record<string, number | null>;
  error: string | null;
}

async function fetchPriceChunk(
  mints: string[]
): Promise<FetchPriceChunkResult> {
  const ids = mints.join(",");
  const prices: Record<string, number | null> = {};

  try {
    const res = await fetch(`https://price.jup.ag/v6/price?ids=${ids}`);
    if (!res.ok) throw new Error(`Price fetch failed: ${res.status}`);
    const json = (await res.json()) as JupiterPriceResponse;

    for (const mint of mints) {
      prices[mint] = json.data[mint]?.price ?? null;
    }
    return { prices, error: null };
  } catch (err) {
    // On any fetch failure, set all mints in this chunk to null
    for (const mint of mints) {
      prices[mint] = null;
    }
    return {
      prices,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

interface UseTokenPricesResult {
  prices: Record<string, number | null>;
  loading: boolean;
  error: string | null;
}

export function useTokenPrices(mints: string[]): UseTokenPricesResult {
  const [prices, setPrices] = useState<Record<string, number | null>>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Use JSON.stringify(mints) as dependency to avoid infinite re-renders
  // when the caller passes a new array reference with the same contents
  const mintsKey = JSON.stringify(mints);

  useEffect(() => {
    if (mints.length === 0) {
      setPrices({});
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const chunks = chunkArray(mints, 100);

    Promise.all(chunks.map(fetchPriceChunk))
      .then((results) => {
        if (cancelled) return;
        const merged: Record<string, number | null> = {};
        const errors: string[] = [];
        for (const chunkResult of results) {
          Object.assign(merged, chunkResult.prices);
          if (chunkResult.error) errors.push(chunkResult.error);
        }
        setPrices(merged);
        setError(errors.length > 0 ? errors.join("; ") : null);
        setLoading(false);
      })
      .catch(() => {
        // fetchPriceChunk never throws (errors are caught internally),
        // but guard anyway.
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mintsKey]);

  return { prices, loading, error };
}

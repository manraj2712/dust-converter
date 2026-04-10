"use client";

import { useState, useEffect } from "react";

const ORCA_PRICES_API = "https://pools-api.mainnet.orca.so/prices";

interface OrcaPricesResponse {
  data?: Record<string, string>;
}

function parsePrice(raw: string | undefined): number | null {
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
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

    fetch(ORCA_PRICES_API)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Orca price fetch failed: ${res.status}`);
        }
        return res.json() as Promise<OrcaPricesResponse>;
      })
      .then((json) => {
        if (cancelled) return;
        const data = json.data ?? {};
        const next: Record<string, number | null> = {};
        for (const mint of mints) {
          next[mint] = parsePrice(data[mint]);
        }
        setPrices(next);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const next: Record<string, number | null> = {};
        for (const mint of mints) {
          next[mint] = null;
        }
        setPrices(next);
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mintsKey]);

  return { prices, loading, error };
}

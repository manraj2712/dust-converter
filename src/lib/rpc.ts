// Server-side only — do NOT add "use client"

import { Connection } from "@solana/web3.js";

const FALLBACK_RPC = "https://api.mainnet-beta.solana.com";

function getRandomRpcEndpoint(): string {
  try {
    const raw = process.env.RPC_ENDPOINTS;
    if (!raw) return FALLBACK_RPC;

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return FALLBACK_RPC;

    return parsed[Math.floor(Math.random() * parsed.length)];
  } catch {
    return FALLBACK_RPC;
  }
}

export function getServerConnection(): Connection {
  return new Connection(getRandomRpcEndpoint(), "confirmed");
}

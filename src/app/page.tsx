"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { useUnifiedWallet } from "@jup-ag/wallet-adapter";
import { VersionedTransaction } from "@solana/web3.js";
import { useJupiterTokenList } from "@/hooks/useJupiterTokenList";
import { useTokenAccounts } from "@/hooks/useTokenAccounts";
import { useTokenPrices } from "@/hooks/useTokenPrices";
import { JupiterToken } from "@/types";
import WalletButton from "@/components/WalletButton";
import { TokenList } from "@/components/TokenList";
import { OutputSelector } from "@/components/OutputSelector";
import { SwapSummary } from "@/components/SwapSummary";
import { toast } from "sonner";

export default function Home() {
  // ── State ──────────────────────────────────────────────────────────────────
  const [selectedMints, setSelectedMints] = useState<Set<string>>(new Set());
  const [outputMint, setOutputMint] = useState<string>("");
  const [outputToken, setOutputToken] = useState<JupiterToken | null>(null);
  const [dustThreshold, setDustThreshold] = useState<number>(1.0);
  const [isSweeping, setIsSweeping] = useState<boolean>(false);

  // Prevents auto-selection from running more than once
  const autoSelectedRef = useRef(false);

  // ── Wallet & Connection ────────────────────────────────────────────────────
  const { publicKey, signTransaction } = useUnifiedWallet();
  const { connection } = useConnection();
  const isConnected = !!publicKey;

  // ── Hooks ──────────────────────────────────────────────────────────────────
  const { tokenMap, loading: tokenListLoading } = useJupiterTokenList();
  const { accounts, loading: accountsLoading, refetch } = useTokenAccounts(tokenMap);

  // Only pass mints to the price hook once accounts are loaded
  const mints = useMemo(() => accounts.map((a) => a.mint), [accounts]);
  const { prices, loading: pricesLoading } = useTokenPrices(mints);

  // ── Auto-select dust accounts (runs once after prices + accounts load) ─────
  useEffect(() => {
    if (autoSelectedRef.current) return;
    if (accountsLoading || pricesLoading) return;
    if (accounts.length === 0) return;

    const dustMints = new Set<string>();
    for (const account of accounts) {
      const price = prices[account.mint];
      if (price == null) continue;
      const usdValue = account.balance * price;
      if (usdValue < dustThreshold) {
        dustMints.add(account.mint);
      }
    }

    if (dustMints.size > 0) {
      setSelectedMints(dustMints);
      autoSelectedRef.current = true;
    }
  }, [accounts, accountsLoading, prices, pricesLoading, dustThreshold]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  function onToggleMint(mint: string) {
    setSelectedMints((prev) => {
      const next = new Set(prev);
      if (next.has(mint)) {
        next.delete(mint);
      } else {
        next.add(mint);
      }
      return next;
    });
  }

  function onSelectOutput(mint: string) {
    setOutputMint(mint);
    setOutputToken(tokenMap?.get(mint) ?? null);
  }

  function onDustThresholdChange(value: number) {
    setDustThreshold(value);
    // Reset auto-selection so it can re-run with the new threshold
    autoSelectedRef.current = false;
  }

  async function handleSweep() {
    if (!publicKey || !signTransaction || !outputMint) return;

    // Build swap array from selected accounts
    const swaps = accounts
      .filter((a) => selectedMints.has(a.mint))
      .map((a) => ({
        inputMint: a.mint,
        rawAmount: a.rawAmount.toString(),
        userTokenAccount: a.tokenAccount,
        programId: a.programId,
      }));

    if (swaps.length === 0) return;

    setIsSweeping(true);
    const toastId = toast.loading(`Building transaction for ${swaps.length} token swap(s)...`);

    try {
      // 1. Ask server to build the combined transaction
      const res = await fetch("/api/build-swap-tx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          swaps,
          outputMint,
          userPublicKey: publicKey.toBase58(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? `Server error ${res.status}`);
      }

      if (data.failedMints?.length > 0) {
        toast.warning(`${data.failedMints.length} token(s) had no route and were skipped`, {
          id: toastId,
        });
      }

      // 2. Deserialize, sign, and send
      const txBytes = Buffer.from(data.transaction, "base64");
      const tx = VersionedTransaction.deserialize(txBytes);

      toast.loading("Waiting for wallet signature...", { id: toastId });
      const signed = await signTransaction(tx);

      toast.loading("Sending transaction...", { id: toastId });
      const signature = await connection.sendRawTransaction(signed.serialize(), {
        skipPreflight: false,
        maxRetries: 3,
      });

      toast.loading("Confirming transaction...", { id: toastId });
      const confirmation = await connection.confirmTransaction(signature, "confirmed");

      if (confirmation.value.err) {
        throw new Error(`Transaction failed: ${JSON.stringify(confirmation.value.err)}`);
      }

      toast.success("Dust swept successfully!", {
        id: toastId,
        description: signature.slice(0, 8) + "...",
        action: {
          label: "View on Solscan",
          onClick: () =>
            window.open(`https://solscan.io/tx/${signature}`, "_blank"),
        },
      });

      // 3. Clear selections and refresh balances
      setSelectedMints(new Set());
      autoSelectedRef.current = false;
      refetch();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("User rejected") || msg.includes("cancelled")) {
        toast.error("Transaction cancelled", { id: toastId });
      } else {
        toast.error("Sweep failed", { id: toastId, description: msg });
      }
    } finally {
      setIsSweeping(false);
    }
  }

  // ── Loading flag ───────────────────────────────────────────────────────────
  const isLoading = tokenListLoading || accountsLoading;

  // ── Render: disconnected ───────────────────────────────────────────────────
  if (!isConnected) {
    return (
      <div className="min-h-screen bg-[#0f0f1a] flex flex-col">
        {/* Navbar */}
        <nav className="flex items-center justify-between px-6 py-4 border-b border-[#1e1e3a]">
          <span className="text-slate-100 font-bold text-lg tracking-tight">
            DustConverter
          </span>
          <WalletButton />
        </nav>

        {/* Centered connect prompt */}
        <div className="flex flex-1 items-center justify-center">
          <div className="bg-[#13131f] border border-[#1e1e3a] rounded-2xl p-10 flex flex-col items-center gap-5 shadow-xl">
            <div className="text-4xl select-none">🧹</div>
            <h2 className="text-slate-100 text-xl font-semibold">
              Connect wallet to get started
            </h2>
            <p className="text-slate-400 text-sm text-center max-w-xs">
              Connect your Solana wallet to view your dust tokens and sweep them
              into a single token.
            </p>
            <WalletButton />
          </div>
        </div>
      </div>
    );
  }

  // ── Render: connected + loading ────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0f0f1a] flex flex-col">
        {/* Navbar */}
        <nav className="flex items-center justify-between px-6 py-4 border-b border-[#1e1e3a]">
          <span className="text-slate-100 font-bold text-lg tracking-tight">
            DustConverter
          </span>
          <WalletButton />
        </nav>

        {/* Skeleton layout */}
        <div className="flex flex-1 gap-4 p-6 overflow-hidden">
          {/* Left panel skeleton — 5 rows */}
          <div className="w-[55%] bg-[#13131f] border border-[#1e1e3a] rounded-2xl p-6 flex flex-col gap-4">
            <div className="h-5 w-32 rounded-md bg-[#1e1e3a] animate-pulse" />
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-[#1e1e3a] animate-pulse shrink-0" />
                <div className="flex flex-col gap-2 flex-1">
                  <div className="h-3 w-24 rounded bg-[#1e1e3a] animate-pulse" />
                  <div className="h-3 w-16 rounded bg-[#1e1e3a] animate-pulse" />
                </div>
                <div className="h-3 w-14 rounded bg-[#1e1e3a] animate-pulse" />
              </div>
            ))}
          </div>

          {/* Right panel skeleton — 2 blocks */}
          <div className="w-[45%] flex flex-col gap-4">
            <div className="bg-[#13131f] border border-[#1e1e3a] rounded-2xl p-6 flex flex-col gap-3">
              <div className="h-4 w-28 rounded bg-[#1e1e3a] animate-pulse" />
              <div className="h-10 w-full rounded-lg bg-[#1e1e3a] animate-pulse" />
            </div>
            <div className="bg-[#13131f] border border-[#1e1e3a] rounded-2xl p-6 flex flex-col gap-3">
              <div className="h-4 w-24 rounded bg-[#1e1e3a] animate-pulse" />
              <div className="h-20 w-full rounded-lg bg-[#1e1e3a] animate-pulse" />
              <div className="h-10 w-full rounded-lg bg-[#1e1e3a] animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Render: connected + loaded ─────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#0f0f1a] flex flex-col">
      {/* Navbar */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-[#1e1e3a]">
        <span className="text-slate-100 font-bold text-lg tracking-tight">
          DustConverter
        </span>
        <WalletButton />
      </nav>

      {/* Split layout */}
      <div className="flex flex-1 gap-4 p-6 overflow-hidden">
        {/* Left panel — 55% */}
        <div className="w-[55%] bg-[#13131f] border border-[#1e1e3a] rounded-2xl overflow-hidden flex flex-col">
          <TokenList
            accounts={accounts}
            prices={prices}
            selectedMints={selectedMints}
            onToggleMint={onToggleMint}
            dustThreshold={dustThreshold}
            onDustThresholdChange={onDustThresholdChange}
            loading={accountsLoading}
          />
        </div>

        {/* Right panel — 45% */}
        <div className="w-[45%] flex flex-col gap-4">
          <div className="bg-[#13131f] border border-[#1e1e3a] rounded-2xl">
            <OutputSelector
              selectedToken={outputToken}
              onSelectToken={(token) => {
                setOutputToken(token);
                setOutputMint(token.address);
              }}
            />
          </div>
          <div className="bg-[#13131f] border border-[#1e1e3a] rounded-2xl flex flex-col flex-1">
            <SwapSummary
              accounts={accounts}
              selectedMints={selectedMints}
              prices={prices}
              outputToken={outputToken}
              isSweeping={isSweeping}
              onSweep={handleSweep}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

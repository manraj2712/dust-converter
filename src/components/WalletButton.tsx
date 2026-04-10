"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";

function truncateAddress(address: string): string {
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

export default function WalletButton() {
  const { publicKey, disconnect, connecting, disconnecting, wallet, connected } =
    useWallet();
  const { setVisible } = useWalletModal();

  if (connecting) {
    return (
      <button
        disabled
        className="flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-400 cursor-not-allowed"
      >
        Connecting…
      </button>
    );
  }

  if (publicKey) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-100">
          <span className="h-2 w-2 rounded-full bg-green-400" />
          {truncateAddress(publicKey.toBase58())}
        </div>
        <button
          onClick={() => { disconnect().catch(() => {}); }}
          disabled={disconnecting}
          className="rounded-lg bg-zinc-800 px-3 py-2 text-sm font-medium text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {disconnecting ? "Disconnecting…" : "Disconnect"}
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => {
        // #region agent log
        fetch("http://127.0.0.1:7779/ingest/e3c17f68-10ed-4388-b431-83f4f7117603", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "b33827",
          },
          body: JSON.stringify({
            sessionId: "b33827",
            runId: "pre",
            hypothesisId: "A",
            location: "src/components/WalletButton.tsx:click_connect",
            message: "Connect Wallet button clicked",
            data: {
              connected,
              connecting,
              disconnecting,
              selectedWalletName: wallet?.adapter?.name ?? null,
              hasWindow: typeof window !== "undefined",
              hasSolanaProvider:
                typeof window !== "undefined" &&
                !!(window as unknown as { solana?: unknown }).solana,
              userAgent:
                typeof navigator !== "undefined" ? navigator.userAgent : null,
            },
            timestamp: Date.now(),
          }),
        }).catch(() => {});
        // #endregion

        setVisible(true);

        // #region agent log
        fetch("http://127.0.0.1:7779/ingest/e3c17f68-10ed-4388-b431-83f4f7117603", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "b33827",
          },
          body: JSON.stringify({
            sessionId: "b33827",
            runId: "pre",
            hypothesisId: "B",
            location: "src/components/WalletButton.tsx:click_connect",
            message: "Wallet modal setVisible(true) invoked",
            data: {},
            timestamp: Date.now(),
          }),
        }).catch(() => {});
        // #endregion
      }}
      className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 active:bg-violet-700 transition-colors"
    >
      Connect Wallet
    </button>
  );
}

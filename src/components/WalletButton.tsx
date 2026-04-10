"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";

function truncateAddress(address: string): string {
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

export default function WalletButton() {
  const { publicKey, disconnect, connecting, disconnecting } = useWallet();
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
      onClick={() => setVisible(true)}
      className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 active:bg-violet-700 transition-colors"
    >
      Connect Wallet
    </button>
  );
}

"use client";

import { useMemo } from "react";
import { ConnectionProvider } from "@solana/wallet-adapter-react";
import { UnifiedWalletProvider } from "@jup-ag/wallet-adapter";

const RPC_ENDPOINT = "https://solana-rpc.publicnode.com";

export default function WalletProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  // UnifiedWalletProvider handles all wallet detection (Wallet Standard + legacy).
  // We still wrap with ConnectionProvider so useConnection() works in child components.
  const wallets = useMemo(() => [], []);

  return (
    <ConnectionProvider endpoint={RPC_ENDPOINT}>
      <UnifiedWalletProvider
        wallets={wallets}
        config={{
          // Reconnect the last chosen wallet after full page reload (localStorage).
          autoConnect: true,
          env: "mainnet-beta",
          metadata: {
            name: "Dust Converter",
            description: "Sweep your Solana dust tokens into a single token",
            url: "https://dustconverter.app",
            iconUrls: [],
          },
          theme: "dark",
        }}
      >
        {children}
      </UnifiedWalletProvider>
    </ConnectionProvider>
  );
}

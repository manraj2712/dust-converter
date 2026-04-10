"use client";

import { useMemo } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import {
  SolflareWalletAdapter,
  LedgerWalletAdapter,
} from "@solana/wallet-adapter-wallets";

const RPC_ENDPOINT = "https://api.mainnet-beta.solana.com";

export default function WalletProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  // Phantom and other Wallet Standard wallets are auto-detected — no need to list them explicitly.
  // Only include adapters for wallets that don't support the Wallet Standard.
  const wallets = useMemo(
    () => [
      new SolflareWalletAdapter(),
      new LedgerWalletAdapter(),
    ],
    []
  );

  return (
    <ConnectionProvider endpoint={RPC_ENDPOINT}>
      <WalletProvider wallets={wallets} autoConnect={false} onError={(error) => console.error('[WalletProvider]', error)}>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

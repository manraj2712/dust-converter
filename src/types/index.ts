export interface JupiterToken {
  address: string;      // mint address
  symbol: string;
  name: string;
  decimals: number;
  logoURI?: string;
  tags?: string[];
}

export interface TokenAccount {
  mint: string;
  symbol: string;
  name: string;
  logoURI?: string;
  balance: number;       // human-readable (divided by 10^decimals)
  rawAmount: bigint;     // raw token amount (for swap calculations)
  decimals: number;
  programId: string;     // either TOKEN_PROGRAM_ID or TOKEN_2022_PROGRAM_ID as string
  tokenAccount: string;  // the token account address (ATA)
}

export interface SwapRequest {
  inputMint: string;
  inputAmount: string;   // raw amount as string
  userTokenAccount: string;
}

import {
  Connection,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  AddressLookupTableAccount,
} from "@solana/web3.js";
import {
  getAssociatedTokenAddressSync,
  createTransferInstruction,
  createAssociatedTokenAccountInstruction,
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
} from "@solana/spl-token";
import { getJupiterOrder } from "@/lib/jupiter";

const FEE_BPS = 10; // 10 basis points = 0.1%

export interface SwapInput {
  inputMint: string;
  rawAmount: string;        // raw token amount as string
  userTokenAccount: string; // user's ATA for this input token
  programId: string;        // TOKEN_PROGRAM_ID or TOKEN_2022_PROGRAM_ID (base58)
}

export interface BuildTxParams {
  swaps: SwapInput[];
  outputMint: string;
  userPublicKey: string;
  connection: Connection;
}

export interface BuildTxResult {
  transaction: string;  // base64-encoded VersionedTransaction for client to sign
  failedMints: string[]; // mints for which Jupiter returned no route
}

interface SwapData {
  input: SwapInput;
  jupiterTx: VersionedTransaction;
  actualAmount: string;
}

export async function buildCombinedTransaction(
  params: BuildTxParams
): Promise<BuildTxResult> {
  const { swaps, outputMint, userPublicKey, connection } = params;

  const userPubkey = new PublicKey(userPublicKey);
  const feeRecipientAddress = process.env.FEE_RECIPIENT_WALLET;
  if (!feeRecipientAddress) {
    throw new Error("FEE_RECIPIENT_WALLET env var is not set");
  }
  const feeRecipient = new PublicKey(feeRecipientAddress);

  const failedMints: string[] = [];
  const successfulSwaps: SwapData[] = [];
  const altAddresses = new Set<string>();

  // Step 1: Call Jupiter for each swap sequentially (avoid rate limiting)
  for (const swap of swaps) {
    try {
      const result = await getJupiterOrder({
        inputMint: swap.inputMint,
        outputMint,
        amount: swap.rawAmount,
        userPublicKey,
        autoSlippage: true,
      });

      const txBytes = Buffer.from(result.transaction, "base64");
      const jupiterTx = VersionedTransaction.deserialize(txBytes);

      // Collect ALT addresses used by this tx
      for (const alt of jupiterTx.message.addressTableLookups) {
        altAddresses.add(alt.accountKey.toBase58());
      }

      successfulSwaps.push({
        input: swap,
        jupiterTx,
        actualAmount: result.inputAmount,
      });
    } catch (err) {
      console.warn(`[tx-builder] Skipping ${swap.inputMint}: ${err}`);
      failedMints.push(swap.inputMint);
    }
  }

  if (successfulSwaps.length === 0) {
    throw new Error(
      "No swaps could be built — all tokens failed to get a Jupiter route"
    );
  }

  // Step 2: Fetch all address lookup table accounts
  const altAccountMap = new Map<string, AddressLookupTableAccount>();
  const altAddressArray = Array.from(altAddresses);

  if (altAddressArray.length > 0) {
    const altInfos = await Promise.all(
      altAddressArray.map((addr) =>
        connection.getAddressLookupTable(new PublicKey(addr))
      )
    );
    for (let i = 0; i < altAddressArray.length; i++) {
      const { value } = altInfos[i];
      if (value) altAccountMap.set(altAddressArray[i], value);
    }
  }

  const allAltAccounts = Array.from(altAccountMap.values());

  // Step 3: Build combined instruction list
  const combinedInstructions: TransactionInstruction[] = [];

  for (const { input, jupiterTx, actualAmount } of successfulSwaps) {
    // Decompile Jupiter instructions
    const decompiled = TransactionMessage.decompile(jupiterTx.message, {
      addressLookupTableAccounts: allAltAccounts,
    });

    // Build fee transfer instruction (SPL token transfer, 10 bps of input amount)
    const feeAmount = BigInt(Math.floor(Number(actualAmount) * FEE_BPS / 10000));

    if (feeAmount > 0n) {
      const tokenProgramId =
        input.programId === TOKEN_2022_PROGRAM_ID.toBase58()
          ? TOKEN_2022_PROGRAM_ID
          : TOKEN_PROGRAM_ID;

      const inputMintPubkey = new PublicKey(input.inputMint);
      const userTokenAccount = new PublicKey(input.userTokenAccount);
      const feeRecipientAta = getAssociatedTokenAddressSync(
        inputMintPubkey,
        feeRecipient,
        false,
        tokenProgramId
      );

      // If fee recipient ATA doesn't exist, add creation instruction
      const feeAtaInfo = await connection.getAccountInfo(feeRecipientAta);
      if (!feeAtaInfo) {
        combinedInstructions.push(
          createAssociatedTokenAccountInstruction(
            userPubkey,      // payer
            feeRecipientAta, // ATA to create
            feeRecipient,    // owner
            inputMintPubkey, // mint
            tokenProgramId
          )
        );
      }

      // Fee transfer: user token account → fee recipient ATA
      combinedInstructions.push(
        createTransferInstruction(
          userTokenAccount,
          feeRecipientAta,
          userPubkey,
          feeAmount,
          [],
          tokenProgramId
        )
      );
    }

    // Append Jupiter swap instructions after fee
    combinedInstructions.push(...decompiled.instructions);
  }

  // Step 4: Get recent blockhash and compile combined VersionedTransaction
  const { blockhash } = await connection.getLatestBlockhash("confirmed");

  const message = new TransactionMessage({
    payerKey: userPubkey,
    recentBlockhash: blockhash,
    instructions: combinedInstructions,
  }).compileToV0Message(allAltAccounts);

  const combinedTx = new VersionedTransaction(message);
  const serialized = Buffer.from(combinedTx.serialize()).toString("base64");

  return { transaction: serialized, failedMints };
}

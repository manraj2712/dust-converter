import {
  Connection,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  AddressLookupTableAccount,
  ComputeBudgetProgram,
} from "@solana/web3.js";
import { getJupiterOrder } from "@/lib/jupiter";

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
  transaction: string;   // base64-encoded VersionedTransaction for client to sign
  failedMints: string[]; // mints for which Jupiter returned no route
}

interface SwapData {
  input: SwapInput;
  jupiterTx: VersionedTransaction;
}

/** Solana rejects identical instructions; each Jupiter route repeats the same compute-budget ixs. */
function stripComputeBudgetInstructions(
  instructions: TransactionInstruction[]
): TransactionInstruction[] {
  return instructions.filter(
    (ix) => !ix.programId.equals(ComputeBudgetProgram.programId)
  );
}

export async function buildCombinedTransaction(
  params: BuildTxParams
): Promise<BuildTxResult> {
  const { swaps, outputMint, userPublicKey, connection } = params;

  const userPubkey = new PublicKey(userPublicKey);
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

      for (const alt of jupiterTx.message.addressTableLookups) {
        altAddresses.add(alt.accountKey.toBase58());
      }

      successfulSwaps.push({ input: swap, jupiterTx });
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

  // Step 3: Decompile each Jupiter tx, drop per-route compute budget ixs (duplicates),
  // then prepend one tx-wide compute budget for the merged swap.
  const bodyInstructions: TransactionInstruction[] = [];

  for (const { jupiterTx } of successfulSwaps) {
    const decompiled = TransactionMessage.decompile(jupiterTx.message, {
      addressLookupTableAccounts: allAltAccounts,
    });
    bodyInstructions.push(
      ...stripComputeBudgetInstructions(decompiled.instructions)
    );
  }

  const combinedInstructions: TransactionInstruction[] = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    ...bodyInstructions,
  ];

  // Step 4: Compile into a single VersionedTransaction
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

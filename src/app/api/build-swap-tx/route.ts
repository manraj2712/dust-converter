import { NextRequest, NextResponse } from "next/server";
import { getServerConnection } from "@/lib/rpc";
import { buildCombinedTransaction, SwapInput } from "@/lib/tx-builder";

interface RequestBody {
  swaps: SwapInput[];
  outputMint: string;
  userPublicKey: string;
}

export async function POST(req: NextRequest) {
  let body: RequestBody;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { swaps, outputMint, userPublicKey } = body;

  // Validate inputs
  if (!Array.isArray(swaps) || swaps.length === 0) {
    return NextResponse.json(
      { error: "swaps must be a non-empty array" },
      { status: 400 }
    );
  }

  if (!outputMint || typeof outputMint !== "string") {
    return NextResponse.json(
      { error: "outputMint is required" },
      { status: 400 }
    );
  }

  if (!userPublicKey || typeof userPublicKey !== "string") {
    return NextResponse.json(
      { error: "userPublicKey is required" },
      { status: 400 }
    );
  }

  // Validate each swap entry
  for (const swap of swaps) {
    if (
      !swap.inputMint ||
      !swap.rawAmount ||
      !swap.userTokenAccount ||
      !swap.programId
    ) {
      return NextResponse.json(
        {
          error:
            "Each swap must have inputMint, rawAmount, userTokenAccount, and programId",
        },
        { status: 400 }
      );
    }
  }

  try {
    const connection = getServerConnection();
    const result = await buildCombinedTransaction({
      swaps,
      outputMint,
      userPublicKey,
      connection,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[build-swap-tx]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

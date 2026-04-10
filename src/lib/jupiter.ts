const JUPITER_ORDER_API = "https://api.jup.ag/swap/v2/order";
const JUPITER_SEARCH_API = "https://datapi.jup.ag/v2/assets/search";

export interface JupiterOrderParams {
  inputMint: string;
  outputMint: string;
  amount: string; // raw amount as string (no decimals applied)
  userPublicKey: string;
  autoSlippage?: boolean; // default true
}

export interface JupiterOrderResult {
  transaction: string; // base64-encoded serialized VersionedTransaction
  inputMint: string;
  outputMint: string;
  inputAmount: string;
  outAmount: string;
}

export async function getJupiterOrder(
  params: JupiterOrderParams
): Promise<JupiterOrderResult> {
  const { inputMint, outputMint, amount, userPublicKey } = params;

  const response = await fetch(
    `${JUPITER_ORDER_API}?inputMint=${inputMint}&outputMint=${outputMint}&amount=${amount}&taker=${userPublicKey}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.JUPITER_API_KEY ?? "",
      },
    }
  );

  if (!response.ok) {
    console.dir({ response }, { depth: null });
    let detail = "";
    try {
      const errBody = await response.text();
      detail = ` — ${errBody}`;
    } catch {
      // ignore parse errors
    }
    console.error(
      `Jupiter Order API returned ${response.status} ${response.statusText}${detail}`
    );
    throw new Error(
      `Jupiter Order API returned ${response.status} ${response.statusText}${detail}`
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: Record<string, any> = await response.json();

  if (!data.transaction || typeof data.transaction !== "string") {
    throw new Error(
      "Jupiter Order API response is missing the `transaction` field"
    );
  }

  return {
    transaction: data.transaction,
    inputMint: data.inputMint ?? inputMint,
    outputMint: data.outputMint ?? outputMint,
    // Jupiter uses `inAmount` at top level; fall back to param value
    inputAmount: data.inAmount ?? data.inputAmount ?? amount,
    outAmount: data.outAmount ?? data.outputAmount ?? "",
  };
}

export interface TokenSearchResult {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  logoURI?: string;
}

export async function searchTokens(
  query: string
): Promise<TokenSearchResult[]> {
  if (!query.trim()) return [];

  const url = `${JUPITER_SEARCH_API}?query=${encodeURIComponent(query)}`;

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        "x-api-key": process.env.JUPITER_API_KEY ?? "",
      },
    });
  } catch (err) {
    console.error("Jupiter token search network error:", err);
    return [];
  }

  if (!response.ok) {
    console.error(
      `Jupiter token search returned ${response.status} ${response.statusText}`
    );
    return [];
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let data: any;
  try {
    data = await response.json();
  } catch {
    return [];
  }

  // datapi may return: an array directly, { tokens: [...] }, or { data: [...] }
  let raw: unknown[];
  if (Array.isArray(data)) {
    raw = data;
  } else if (Array.isArray(data?.tokens)) {
    raw = data.tokens;
  } else if (Array.isArray(data?.data)) {
    raw = data.data;
  } else {
    return [];
  }

  return raw
    .filter(
      (item): item is Record<string, unknown> =>
        item !== null && typeof item === "object"
    )
    .map((item) => ({
      address: String(item.address ?? item.mint ?? ""),
      symbol: String(item.symbol ?? ""),
      name: String(item.name ?? ""),
      decimals: Number(item.decimals ?? 0),
      logoURI:
        typeof item.logoURI === "string" || typeof item.logoUri === "string"
          ? String(item.logoURI ?? item.logoUri)
          : undefined,
    }))
    .filter((t) => t.address !== "");
}

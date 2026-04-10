import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("wallet providers explicitly include Phantom adapter", () => {
  const source = readFileSync("src/components/WalletProviders.tsx", "utf8");

  assert.match(source, /PhantomWalletAdapter/);
  assert.match(source, /new PhantomWalletAdapter\(/);
});

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { decryptSecret, encryptSecret } from "../utils/cryptoUtils.js";

process.env.TOKEN_ENCRYPTION_KEY =
  process.env.TOKEN_ENCRYPTION_KEY || crypto.randomBytes(32).toString("hex");

test("encrypts and decrypts secrets cleanly with random IVs", () => {
  const secret = "ghp_test_token_value_123456";
  const cipher1 = encryptSecret(secret);
  const cipher2 = encryptSecret(secret);

  assert.notEqual(cipher1, secret);
  assert.notEqual(cipher1, cipher2);
  assert.equal(decryptSecret(cipher1), secret);
  assert.equal(decryptSecret(cipher2), secret);
});

test("rejects tampered ciphertext", () => {
  const cipher = encryptSecret("my-secret");
  const parts = cipher.split(":");
  const tampered = `${parts[0]}:${parts[1]}:${"ff".repeat(parts[2].length / 2)}`;
  assert.throws(() => decryptSecret(tampered));
});

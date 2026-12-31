import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  createRateLimiter,
  verifyGitHubWebhookSignature,
} from "../middleware/securityMiddleware.js";

test("verifies valid GitHub HMAC-SHA256 webhook signature and rejects tampered body", () => {
  const secret = "webhook-test-secret";
  const body = Buffer.from(JSON.stringify({ action: "opened", number: 5 }));
  const sig = `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;

  assert.equal(verifyGitHubWebhookSignature(body, sig, secret), true);
  assert.equal(verifyGitHubWebhookSignature(Buffer.from("tampered"), sig, secret), false);
  assert.equal(verifyGitHubWebhookSignature(body, "sha256=bad", secret), false);
  assert.equal(verifyGitHubWebhookSignature(body, sig, ""), false);
});

test("rate limiter blocks requests after threshold", () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
  const req = { ip: "127.0.0.1" };
  let blockedStatus = null;
  const res = {
    setHeader() {},
    status(code) {
      blockedStatus = code;
      return { json() {} };
    },
  };

  let passed = 0;
  limiter(req, res, () => { passed += 1; });
  limiter(req, res, () => { passed += 1; });
  limiter(req, res, () => { passed += 1; });

  assert.equal(passed, 2);
  assert.equal(blockedStatus, 429);
});

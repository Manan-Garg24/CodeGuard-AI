import test from "node:test";
import assert from "node:assert/strict";
import { loginSchema, registerSchema } from "../validators/authValidator.js";
import { triggerAnalysisSchema } from "../validators/analysisValidator.js";

test("registerSchema rejects short passwords and invalid emails", () => {
  const bad = registerSchema.safeParse({
    name: "A",
    email: "not-an-email",
    password: "short",
  });
  assert.equal(bad.success, false);
});

test("loginSchema accepts valid credentials", () => {
  const ok = loginSchema.safeParse({
    email: "student@example.com",
    password: "Password123",
  });
  assert.equal(ok.success, true);
});

test("triggerAnalysisSchema requires positive integer ids", () => {
  assert.equal(
    triggerAnalysisSchema.safeParse({ repositoryId: 1, prNumber: 5 }).success,
    true
  );
  assert.equal(
    triggerAnalysisSchema.safeParse({ repositoryId: -1, prNumber: 0 }).success,
    false
  );
});

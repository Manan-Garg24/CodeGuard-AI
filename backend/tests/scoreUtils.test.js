import test from "node:test";
import assert from "node:assert/strict";
import { calculateAnalysisScores } from "../utils/scoreUtils.js";

test("returns 100/100 and zero counts for empty findings", () => {
  const result = calculateAnalysisScores([]);
  assert.equal(result.securityScore, 100);
  assert.equal(result.qualityScore, 100);
  assert.deepEqual(result.counts, {
    total: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  });
});

test("deducts security and quality findings into separate scores", () => {
  const result = calculateAnalysisScores([
    { category: "secret", severity: "critical" },
    { category: "security", severity: "medium" },
    { category: "bug", severity: "high" },
    { category: "code_quality", severity: "low" },
  ]);
  assert.equal(result.securityScore, 67);
  assert.equal(result.qualityScore, 86);
  assert.equal(result.counts.total, 4);
  assert.equal(result.counts.critical, 1);
  assert.equal(result.counts.high, 1);
  assert.equal(result.counts.medium, 1);
  assert.equal(result.counts.low, 1);
});

test("clamps scores at 0 minimum", () => {
  const result = calculateAnalysisScores(
    Array.from({ length: 6 }, () => ({ category: "security", severity: "critical" }))
  );
  assert.equal(result.securityScore, 0);
});

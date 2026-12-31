import test from "node:test";
import assert from "node:assert/strict";
import { enqueueAnalysisJob, getQueueBackendMode } from "../services/queueService.js";

test("uses postgres-durable-local queue mode when REDIS_URL is unset", () => {
  const prev = process.env.REDIS_URL;
  delete process.env.REDIS_URL;
  assert.equal(getQueueBackendMode(), "postgres-durable-local");
  if (prev) process.env.REDIS_URL = prev;
});

test("deduplicates concurrent jobs with identical PR and head SHA", async () => {
  const prev = process.env.REDIS_URL;
  delete process.env.REDIS_URL;

  let runs = 0;
  const processor = async () => {
    runs += 1;
    await new Promise((r) => setTimeout(r, 40));
  };

  const payload = { jobId: 101, pullRequest: { id: 55, head_sha: "abc123" } };
  await enqueueAnalysisJob(payload, processor);
  await enqueueAnalysisJob(payload, processor);

  await new Promise((r) => setTimeout(r, 90));
  assert.equal(runs, 1);

  if (prev) process.env.REDIS_URL = prev;
});

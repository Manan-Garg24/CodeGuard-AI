import { Queue, Worker } from "bullmq";

const MAX_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 2000;

let bullQueue = null;
let bullWorker = null;
const activeLocalJobs = new Set();

export function getQueueBackendMode() {
  return process.env.REDIS_URL ? "bullmq-redis" : "postgres-durable-local";
}

function getRedisConnectionConfig() {
  return {
    url: process.env.REDIS_URL,
    maxRetriesPerRequest: null,
  };
}

export function initializeAnalysisWorker(processor) {
  if (!process.env.REDIS_URL || bullWorker) {
    return;
  }

  const connection = getRedisConnectionConfig();
  bullQueue = new Queue("pr-analysis", { connection });
  bullWorker = new Worker(
    "pr-analysis",
    async (job) => processor(job.data),
    { connection, concurrency: 2 }
  );

  bullWorker.on("failed", (job, err) => {
    console.error(`BullMQ job ${job?.id} failed:`, err?.message);
  });
}

async function runWithLocalRetries(payload, processor, attempt = 1) {
  try {
    await processor(payload);
  } catch (err) {
    if (attempt < MAX_ATTEMPTS) {
      const delayMs = BASE_BACKOFF_MS * 2 ** (attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return runWithLocalRetries(payload, processor, attempt + 1);
    }
    throw err;
  }
}

export async function enqueueAnalysisJob(payload, processor) {
  const dedupeKey = `pr-${payload.pullRequest.id}-${payload.pullRequest.head_sha || payload.jobId}`;

  if (process.env.REDIS_URL) {
    initializeAnalysisWorker(processor);
    const bullJob = await bullQueue.add("analyze-pr", payload, {
      jobId: dedupeKey,
      attempts: MAX_ATTEMPTS,
      backoff: { type: "exponential", delay: BASE_BACKOFF_MS },
      removeOnComplete: 50,
      removeOnFail: 50,
    });
    return { mode: "bullmq-redis", queueJobId: String(bullJob.id) };
  }

  if (activeLocalJobs.has(dedupeKey)) {
    return { mode: "postgres-durable-local", queueJobId: dedupeKey };
  }

  activeLocalJobs.add(dedupeKey);
  setImmediate(async () => {
    try {
      await runWithLocalRetries(payload, processor);
    } catch (err) {
      console.error(`Local analysis job ${payload.jobId} exhausted retries:`, err?.message);
    } finally {
      activeLocalJobs.delete(dedupeKey);
    }
  });

  return { mode: "postgres-durable-local", queueJobId: dedupeKey };
}

export async function closeAnalysisQueue() {
  if (bullWorker) {
    await bullWorker.close();
    bullWorker = null;
  }
  if (bullQueue) {
    await bullQueue.close();
    bullQueue = null;
  }
}

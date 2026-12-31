import {
  createAnalysisJob,
  findActiveJobForPullRequest,
  findAnalysisJobByIdForUser,
  findAnalysisJobsByUserId,
  updateAnalysisJob,
} from "../models/analysisJobModel.js";
import {
  findFindingsForUser,
  findReviewByJobIdForUser,
  getDashboardStatsForUser,
  saveReviewReportTransaction,
} from "../models/reviewModel.js";
import { getPullRequestDetails } from "./githubService.js";
import { enqueueAnalysisJob } from "./queueService.js";
import { calculateAnalysisScores } from "../utils/scoreUtils.js";
import { AppError } from "../utils/appError.js";

function getAiServiceConfig() {
  return {
    baseUrl: process.env.AI_SERVICE_URL || "http://127.0.0.1:8000",
    apiKey: process.env.AI_SERVICE_API_KEY || "",
  };
}

async function callAiService(payload) {
  const { baseUrl, apiKey } = getAiServiceConfig();
  const headers = { "Content-Type": "application/json" };
  if (apiKey) {
    headers["X-API-Key"] = apiKey;
  }

  const response = await fetch(`${baseUrl}/analyze`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60000),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new AppError(
      `AI analysis service error (${response.status}): ${text || "request failed"}`,
      502
    );
  }

  return response.json();
}

export async function processAnalysisJob({ jobId, repository, pullRequest, files }) {
  try {
    await updateAnalysisJob(jobId, {
      status: "running",
      startedAt: new Date().toISOString(),
      incrementAttempts: true,
    });

    const aiResult = await callAiService({
      repository_full_name: repository.full_name,
      pr_number: pullRequest.pr_number,
      pr_title: pullRequest.title,
      pr_author: pullRequest.author,
      base_branch: pullRequest.base_branch,
      head_branch: pullRequest.head_branch,
      files,
    });

    const findings = Array.isArray(aiResult.findings) ? aiResult.findings : [];
    const { securityScore, qualityScore, counts } =
      calculateAnalysisScores(findings);

    await saveReviewReportTransaction({
      repositoryId: repository.id,
      pullRequestId: pullRequest.id,
      analysisJobId: jobId,
      prSummary: aiResult.pr_summary || "",
      overallSummary: aiResult.overall_summary || "",
      securityScore,
      qualityScore,
      counts,
      findings,
    });

    await updateAnalysisJob(jobId, {
      status: "completed",
      completedAt: new Date().toISOString(),
    });
  } catch (err) {
    await updateAnalysisJob(jobId, {
      status: "failed",
      errorMessage: err.message || "Analysis execution failed.",
      completedAt: new Date().toISOString(),
    }).catch((updateErr) => {
      console.error(`Failed updating job ${jobId} status:`, updateErr.message);
    });
    throw err;
  }
}

export async function triggerPullRequestAnalysis(
  userId,
  { repositoryId, prNumber }
) {
  const { repository, pullRequest, files } = await getPullRequestDetails(
    userId,
    repositoryId,
    prNumber
  );

  const activeJob = await findActiveJobForPullRequest(pullRequest.id);
  if (activeJob) {
    return activeJob;
  }

  const pendingJob = await createAnalysisJob({
    pullRequestId: pullRequest.id,
    triggeredByUserId: userId,
    status: "pending",
  });

  const { queueJobId } = await enqueueAnalysisJob(
    {
      jobId: pendingJob.id,
      repository,
      pullRequest,
      files,
    },
    processAnalysisJob
  );

  return updateAnalysisJob(pendingJob.id, {
    status: "queued",
    queueJobId,
  });
}

export async function listUserAnalysisJobs(userId) {
  return findAnalysisJobsByUserId(userId);
}

export async function getAnalysisJobReport(userId, jobId) {
  const job = await findAnalysisJobByIdForUser(jobId, userId);
  if (!job) {
    throw new AppError("Analysis job not found.", 404);
  }

  const review = await findReviewByJobIdForUser(jobId, userId);
  return { job, review };
}

export async function listUserFindings(userId, filters) {
  return findFindingsForUser(userId, filters);
}

export async function getUserDashboardSummary(userId) {
  return getDashboardStatsForUser(userId);
}

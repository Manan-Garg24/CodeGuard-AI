import {
  getAnalysisJobReport,
  getUserDashboardSummary,
  listUserAnalysisJobs,
  listUserFindings,
  triggerPullRequestAnalysis,
} from "../services/analysisService.js";
import { AppError } from "../utils/appError.js";

export async function trigger(req, res, next) {
  try {
    const job = await triggerPullRequestAnalysis(req.user.id, req.body);
    return res.status(202).json({
      success: true,
      message: "Analysis job queued.",
      data: { job },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listJobs(req, res, next) {
  try {
    const jobs = await listUserAnalysisJobs(req.user.id);
    return res.status(200).json({ success: true, data: { jobs } });
  } catch (err) {
    return next(err);
  }
}

export async function getJobReport(req, res, next) {
  try {
    const jobId = Number(req.params.jobId);
    if (!Number.isInteger(jobId) || jobId <= 0) {
      throw new AppError("Invalid job id.", 400);
    }

    const report = await getAnalysisJobReport(req.user.id, jobId);
    return res.status(200).json({ success: true, data: report });
  } catch (err) {
    return next(err);
  }
}

export async function listFindings(req, res, next) {
  try {
    const findings = await listUserFindings(req.user.id, {
      severity: req.query.severity || undefined,
      category: req.query.category || undefined,
      source: req.query.source || undefined,
    });
    return res.status(200).json({ success: true, data: { findings } });
  } catch (err) {
    return next(err);
  }
}

export async function getSummary(req, res, next) {
  try {
    const dashboard = await getUserDashboardSummary(req.user.id);
    return res.status(200).json({ success: true, data: dashboard });
  } catch (err) {
    return next(err);
  }
}

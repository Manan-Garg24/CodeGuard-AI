import { verifyGitHubWebhookSignature } from "../middleware/securityMiddleware.js";
import {
  buildGitHubOAuthUrl,
  completeGitHubOAuth,
  connectGitHubWithToken,
  disconnectGitHub,
  getGitHubStatus,
  getPullRequestDetails,
  getUserRepositories,
  listRemoteGitHubRepositories,
  selectRepositoryForUser,
  setRepositoryActiveState,
  syncPullRequestsForRepository,
} from "../services/githubService.js";
import { AppError } from "../utils/appError.js";

function parsePositiveInt(value, label) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return parsed;
}

export async function status(req, res, next) {
  try {
    const data = await getGitHubStatus(req.user.id);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export function getOAuthUrl(req, res, next) {
  try {
    const url = buildGitHubOAuthUrl(req.user.id);
    return res.status(200).json({ success: true, data: { url } });
  } catch (err) {
    return next(err);
  }
}

export async function oauthCallback(req, res) {
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  try {
    const redirectUrl = await completeGitHubOAuth({
      code: req.query.code,
      state: req.query.state,
    });
    return res.redirect(redirectUrl);
  } catch {
    return res.redirect(`${frontendUrl}/settings?github=error&reason=oauth_failed`);
  }
}

export async function connectWithToken(req, res, next) {
  try {
    const account = await connectGitHubWithToken(req.user.id, req.body.token);
    return res.status(200).json({
      success: true,
      message: "GitHub account connected.",
      data: { account },
    });
  } catch (err) {
    return next(err);
  }
}

export async function disconnect(req, res, next) {
  try {
    await disconnectGitHub(req.user.id);
    return res.status(200).json({
      success: true,
      message: "GitHub account disconnected.",
    });
  } catch (err) {
    return next(err);
  }
}

export async function listRemoteRepos(req, res, next) {
  try {
    const repositories = await listRemoteGitHubRepositories(req.user.id);
    return res.status(200).json({ success: true, data: { repositories } });
  } catch (err) {
    return next(err);
  }
}

export async function listRepositories(req, res, next) {
  try {
    const repositories = await getUserRepositories(req.user.id);
    return res.status(200).json({ success: true, data: { repositories } });
  } catch (err) {
    return next(err);
  }
}

export async function selectRepository(req, res, next) {
  try {
    const repository = await selectRepositoryForUser(req.user.id, req.body);
    return res.status(201).json({
      success: true,
      message: "Repository imported.",
      data: { repository },
    });
  } catch (err) {
    return next(err);
  }
}

export async function toggleRepository(req, res, next) {
  try {
    const repoId = parsePositiveInt(req.params.repoId, "repository id");
    const repository = await setRepositoryActiveState(
      req.user.id,
      repoId,
      req.body.isActive
    );
    return res.status(200).json({ success: true, data: { repository } });
  } catch (err) {
    return next(err);
  }
}

export async function listPullRequests(req, res, next) {
  try {
    const repoId = parsePositiveInt(req.params.repoId, "repository id");
    const data = await syncPullRequestsForRepository(
      req.user.id,
      repoId,
      req.query.state
    );
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export async function pullRequestDetails(req, res, next) {
  try {
    const repoId = parsePositiveInt(req.params.repoId, "repository id");
    const prNumber = parsePositiveInt(req.params.prNumber, "pull request number");
    const data = await getPullRequestDetails(req.user.id, repoId, prNumber);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

export function handleWebhook(req, res, next) {
  try {
    const secret = process.env.GITHUB_WEBHOOK_SECRET || "";
    const signature = req.headers["x-hub-signature-256"];
    if (!verifyGitHubWebhookSignature(req.rawBody, signature, secret)) {
      throw new AppError("Invalid GitHub webhook signature.", 401);
    }

    const event = req.headers["x-github-event"];
    if (event === "ping") {
      return res.status(200).json({ success: true, message: "pong" });
    }

    if (event === "pull_request") {
      const action = req.body?.action;
      const prNumber = req.body?.number;
      const repoFullName = req.body?.repository?.full_name;
      return res.status(202).json({
        success: true,
        message: `Webhook received for ${repoFullName || "repository"} PR #${prNumber || "?"} (${action || "unknown"}).`,
      });
    }

    return res.status(200).json({ success: true, message: `Ignored event: ${event}` });
  } catch (err) {
    return next(err);
  }
}

import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import {
  deleteGitHubAccountByUserId,
  findGitHubAccountByGitHubId,
  findGitHubAccountByUserId,
  findGitHubCredentialsByUserId,
  upsertGitHubAccount,
} from "../models/githubModel.js";
import {
  findRepositoriesByUserId,
  findRepositoryByIdForUser,
  updateRepositoryActive,
  upsertRepository,
} from "../models/repositoryModel.js";
import {
  findPullRequestsByRepositoryId,
  upsertPullRequest,
} from "../models/pullRequestModel.js";
import { getJwtSecret } from "./authService.js";
import { decryptSecret, encryptSecret } from "../utils/cryptoUtils.js";
import { AppError } from "../utils/appError.js";

const GITHUB_API_BASE = "https://api.github.com";

function getOAuthConfig() {
  return {
    clientId: process.env.GITHUB_CLIENT_ID || "",
    clientSecret: process.env.GITHUB_CLIENT_SECRET || "",
    redirectUri:
      process.env.GITHUB_REDIRECT_URI ||
      "http://localhost:5000/api/github/oauth/callback",
    frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
  };
}

async function githubFetch(endpoint, token, { accept = "application/vnd.github+json", rawText = false } = {}) {
  const response = await fetch(`${GITHUB_API_BASE}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: accept,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "CodeGuard-AI",
    },
    signal: AbortSignal.timeout(15000),
  });

  if (response.status === 401) {
    throw new AppError(
      "GitHub token is invalid or expired. Please reconnect your GitHub account.",
      401
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    let message = `GitHub API request failed (${response.status}).`;
    try {
      const parsed = JSON.parse(text);
      if (parsed?.message) message = `GitHub API: ${parsed.message}`;
    } catch {
      // Keep fallback message
    }
    throw new AppError(message, response.status >= 500 ? 502 : response.status);
  }

  if (rawText) {
    return response.text();
  }
  return response.json();
}

async function saveGitHubConnection(userId, token, scope = "") {
  const ghUser = await githubFetch("/user", token);

  const existingOwner = await findGitHubAccountByGitHubId(ghUser.id);
  if (existingOwner && existingOwner.user_id !== userId) {
    throw new AppError(
      "This GitHub account is already linked to another CodeGuard AI user.",
      409
    );
  }

  const encryptedToken = encryptSecret(token);
  return upsertGitHubAccount({
    userId,
    githubUserId: ghUser.id,
    username: ghUser.login,
    avatarUrl: ghUser.avatar_url || null,
    accessTokenEncrypted: encryptedToken,
    tokenScope: scope || null,
  });
}

async function getDecryptedTokenForUser(userId) {
  const credentials = await findGitHubCredentialsByUserId(userId);
  if (!credentials) {
    throw new AppError(
      "GitHub account is not connected. Connect GitHub in Settings first.",
      400
    );
  }
  return decryptSecret(credentials.access_token_encrypted);
}

export async function getGitHubStatus(userId) {
  const account = await findGitHubAccountByUserId(userId);
  const { clientId, clientSecret } = getOAuthConfig();

  return {
    connected: Boolean(account),
    oauthConfigured: Boolean(clientId && clientSecret),
    account,
  };
}

export function buildGitHubOAuthUrl(userId) {
  const { clientId, clientSecret, redirectUri } = getOAuthConfig();
  if (!clientId || !clientSecret) {
    throw new AppError(
      "GitHub OAuth is not configured on the server yet. Use a Personal Access Token or add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.",
      400
    );
  }

  const state = jwt.sign(
    {
      sub: userId,
      purpose: "github_oauth",
      nonce: crypto.randomBytes(16).toString("hex"),
    },
    getJwtSecret(),
    { expiresIn: "10m" }
  );

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "repo read:user",
    state,
  });

  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function completeGitHubOAuth({ code, state }) {
  const { clientId, clientSecret, redirectUri, frontendUrl } = getOAuthConfig();

  if (!code || !state) {
    return `${frontendUrl}/settings?github=error&reason=missing_params`;
  }

  let payload;
  try {
    payload = jwt.verify(state, getJwtSecret());
  } catch {
    return `${frontendUrl}/settings?github=error&reason=invalid_state`;
  }

  if (payload?.purpose !== "github_oauth" || !payload?.sub) {
    return `${frontendUrl}/settings?github=error&reason=invalid_state`;
  }

  const tokenResponse = await fetch(
    "https://github.com/login/oauth/access_token",
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
      signal: AbortSignal.timeout(15000),
    }
  );

  const tokenData = await tokenResponse.json();
  if (!tokenData.access_token) {
    return `${frontendUrl}/settings?github=error&reason=token_exchange_failed`;
  }

  await saveGitHubConnection(
    payload.sub,
    tokenData.access_token,
    tokenData.scope || ""
  );

  return `${frontendUrl}/settings?github=connected`;
}

export async function connectGitHubWithToken(userId, token) {
  return saveGitHubConnection(userId, token, "pat");
}

export async function disconnectGitHub(userId) {
  return deleteGitHubAccountByUserId(userId);
}

export async function listRemoteGitHubRepositories(userId) {
  const token = await getDecryptedTokenForUser(userId);
  const [remoteRepos, savedRepos] = await Promise.all([
    githubFetch("/user/repos?sort=updated&per_page=50&affiliation=owner,collaborator", token),
    findRepositoriesByUserId(userId),
  ]);

  const savedByGitHubId = new Map(
    savedRepos.map((repo) => [Number(repo.github_repo_id), repo])
  );

  return remoteRepos.map((repo) => {
    const saved = savedByGitHubId.get(Number(repo.id));
    return {
      githubRepoId: repo.id,
      owner: repo.owner.login,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description,
      defaultBranch: repo.default_branch || "main",
      language: repo.language,
      isPrivate: Boolean(repo.private),
      htmlUrl: repo.html_url,
      updatedAt: repo.updated_at,
      imported: Boolean(saved),
      localRepositoryId: saved?.id || null,
    };
  });
}

export async function selectRepositoryForUser(userId, repoInput) {
  return upsertRepository({
    userId,
    ...repoInput,
  });
}

export async function getUserRepositories(userId) {
  return findRepositoriesByUserId(userId);
}

export async function setRepositoryActiveState(userId, repoId, isActive) {
  const updated = await updateRepositoryActive(repoId, userId, isActive);
  if (!updated) {
    throw new AppError("Repository not found.", 404);
  }
  return updated;
}

export async function syncPullRequestsForRepository(userId, repoId, state = "all") {
  const repo = await findRepositoryByIdForUser(repoId, userId);
  if (!repo) {
    throw new AppError("Repository not found.", 404);
  }

  const allowedState = ["open", "closed", "all"].includes(state) ? state : "all";
  const token = await getDecryptedTokenForUser(userId);

  const remotePrs = await githubFetch(
    `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/pulls?state=${allowedState}&sort=updated&direction=desc&per_page=30`,
    token
  );

  for (const pr of remotePrs) {
    await upsertPullRequest({
      repositoryId: repo.id,
      githubPrId: pr.id,
      prNumber: pr.number,
      title: pr.title,
      author: pr.user?.login || "unknown",
      state: pr.merged_at ? "merged" : pr.state,
      baseBranch: pr.base?.ref || repo.default_branch,
      headBranch: pr.head?.ref || "unknown",
      headSha: pr.head?.sha || null,
      htmlUrl: pr.html_url || null,
    });
  }

  const stored = await findPullRequestsByRepositoryId(repo.id);
  const filtered =
    allowedState === "open"
      ? stored.filter((pr) => pr.state === "open")
      : allowedState === "closed"
        ? stored.filter((pr) => pr.state !== "open")
        : stored;

  return { repository: repo, pullRequests: filtered };
}

export async function getPullRequestDetails(userId, repoId, prNumber) {
  const repo = await findRepositoryByIdForUser(repoId, userId);
  if (!repo) {
    throw new AppError("Repository not found.", 404);
  }

  const token = await getDecryptedTokenForUser(userId);
  const basePath = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/pulls/${Number(prNumber)}`;

  const [prMeta, files, diff] = await Promise.all([
    githubFetch(basePath, token),
    githubFetch(`${basePath}/files?per_page=100`, token),
    githubFetch(basePath, token, {
      accept: "application/vnd.github.v3.diff",
      rawText: true,
    }),
  ]);

  const storedPr = await upsertPullRequest({
    repositoryId: repo.id,
    githubPrId: prMeta.id,
    prNumber: prMeta.number,
    title: prMeta.title,
    author: prMeta.user?.login || "unknown",
    state: prMeta.merged_at ? "merged" : prMeta.state,
    baseBranch: prMeta.base?.ref || repo.default_branch,
    headBranch: prMeta.head?.ref || "unknown",
    headSha: prMeta.head?.sha || null,
    htmlUrl: prMeta.html_url || null,
    additions: prMeta.additions || 0,
    deletions: prMeta.deletions || 0,
    changedFilesCount: prMeta.changed_files || files.length,
  });

  const normalizedFiles = files.map((file) => ({
    filename: file.filename,
    status: file.status,
    additions: file.additions,
    deletions: file.deletions,
    changes: file.changes,
    patch: file.patch || "",
  }));

  return {
    repository: repo,
    pullRequest: storedPr,
    files: normalizedFiles,
    diff,
  };
}

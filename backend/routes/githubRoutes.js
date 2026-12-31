import express from "express";
import {
  connectWithToken,
  disconnect,
  getOAuthUrl,
  handleWebhook,
  listPullRequests,
  listRemoteRepos,
  listRepositories,
  oauthCallback,
  pullRequestDetails,
  selectRepository,
  status,
  toggleRepository,
} from "../controllers/githubController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import {
  connectTokenSchema,
  selectRepositorySchema,
  toggleRepositorySchema,
} from "../validators/githubValidator.js";

const router = express.Router();

router.get("/oauth/callback", oauthCallback);
router.post("/webhook", handleWebhook);

router.use(requireAuth);

router.get("/status", status);
router.get("/oauth/url", getOAuthUrl);
router.post("/connect-token", validateBody(connectTokenSchema), connectWithToken);
router.delete("/disconnect", disconnect);

router.get("/remote-repos", listRemoteRepos);
router.get("/repositories", listRepositories);
router.post("/repositories", validateBody(selectRepositorySchema), selectRepository);
router.patch("/repositories/:repoId", validateBody(toggleRepositorySchema), toggleRepository);

router.get("/repositories/:repoId/pulls", listPullRequests);
router.get("/repositories/:repoId/pulls/:prNumber", pullRequestDetails);

export default router;

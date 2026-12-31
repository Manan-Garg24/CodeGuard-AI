import express from "express";
import {
  getJobReport,
  getSummary,
  listFindings,
  listJobs,
  trigger,
} from "../controllers/analysisController.js";
import { requireAuth } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import { triggerAnalysisSchema } from "../validators/analysisValidator.js";

const router = express.Router();

router.use(requireAuth);

router.get("/summary", getSummary);
router.get("/findings", listFindings);
router.get("/jobs", listJobs);
router.get("/jobs/:jobId", getJobReport);
router.post("/trigger", validateBody(triggerAnalysisSchema), trigger);

export default router;

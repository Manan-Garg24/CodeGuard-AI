import { z } from "zod";

export const triggerAnalysisSchema = z.object({
  repositoryId: z.number().int().positive(),
  prNumber: z.number().int().positive(),
});

import { z } from "zod";

export const connectTokenSchema = z.object({
  token: z
    .string({ required_error: "GitHub token is required." })
    .trim()
    .min(10, "GitHub token looks too short."),
});

export const selectRepositorySchema = z.object({
  githubRepoId: z.number().int().positive(),
  owner: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(150),
  fullName: z.string().trim().min(1).max(255),
  defaultBranch: z.string().trim().min(1).max(100).optional(),
  language: z.string().trim().max(80).nullable().optional(),
  isPrivate: z.boolean().optional(),
});

export const toggleRepositorySchema = z.object({
  isActive: z.boolean(),
});

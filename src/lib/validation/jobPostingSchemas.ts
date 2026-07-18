/**
 * What this file does: Validates job posting filters, employer submissions, and admin review actions.
 * What calls it: Job posting routes under src/app/api and saved search validation.
 * What it calls: Shared primitives in src/lib/validation/commonSchemas.ts and domain constants in src/types/domain.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * treating query-string parsing as "just strings" and accidentally accepting impossible filter combinations.
 */

import { z } from "zod";

import {
  employmentTypes,
  jobPostingStatuses,
  moderationReasons,
  savedSearchScopes
} from "@/types/domain";
import {
  optionalTextSchema,
  trimmedStringSchema
} from "@/lib/validation/commonSchemas";

export const employmentTypeSchema = z.enum(employmentTypes);
export const jobPostingStatusSchema = z.enum(jobPostingStatuses);
export const moderationReasonSchema = z.enum(moderationReasons);
export const savedSearchScopeSchema = z.enum(savedSearchScopes);

export const employerJobPostingCreateSchema = z
  .object({
    title: trimmedStringSchema.max(120),
    description: trimmedStringSchema.min(50).max(6000),
    location: trimmedStringSchema.max(120),
    employmentType: employmentTypeSchema,
    salaryMin: z.number().int().min(0).optional(),
    salaryMax: z.number().int().min(0).optional()
  })
  .superRefine((value, ctx) => {
    if (
      value.salaryMin !== undefined &&
      value.salaryMax !== undefined &&
      value.salaryMin > value.salaryMax
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["salaryMax"],
        message: "salaryMax must be greater than or equal to salaryMin"
      });
    }
  });

export const adminJobPostingFilterSchema = z.object({
  query: z.string().trim().optional(),
  statuses: z.array(jobPostingStatusSchema).optional(),
  organizationId: z.string().trim().optional(),
  location: z.string().trim().optional(),
  employmentTypes: z.array(employmentTypeSchema).optional(),
  hasOpenFlags: z.boolean().optional()
});

export const approveJobPostingSchema = z.object({
  reviewNote: optionalTextSchema
});

export const rejectJobPostingSchema = z.object({
  rejectionReason: trimmedStringSchema.max(500)
});

export const moderationFlagCreateSchema = z.object({
  reason: moderationReasonSchema,
  note: trimmedStringSchema.max(500)
});

export const moderationFlagResolveSchema = z.object({
  resolutionNote: trimmedStringSchema.max(500)
});

export type AdminJobPostingFilters = z.infer<typeof adminJobPostingFilterSchema>;
export type EmployerJobPostingCreateInput = z.infer<typeof employerJobPostingCreateSchema>;

// ⚠️ SENIOR NOTE: The salary refinement belongs here, not in React, so employer and non-UI clients get the same protection.

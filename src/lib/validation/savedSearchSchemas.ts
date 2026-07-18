/**
 * What this file does: Validates saved search create/update payloads and internal run requests.
 * What calls it: Saved search routes and src/services/savedSearchService.ts.
 * What it calls: Job posting filter schemas from src/lib/validation/jobPostingSchemas.ts and zod.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * storing arbitrary JSON without validating it, then discovering broken saved searches weeks later.
 */

import { z } from "zod";

import {
  adminJobPostingFilterSchema,
  savedSearchScopeSchema
} from "@/lib/validation/jobPostingSchemas";
import { trimmedStringSchema } from "@/lib/validation/commonSchemas";

export const savedSearchFiltersSchema = adminJobPostingFilterSchema.extend({
  reasons: z.array(z.string().trim()).optional()
});

export const createSavedSearchSchema = z.object({
  name: trimmedStringSchema.max(80),
  scope: savedSearchScopeSchema,
  filters: savedSearchFiltersSchema
});

export const updateSavedSearchSchema = createSavedSearchSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  {
    message: "At least one field must be provided"
  }
);

export const runSavedSearchSchema = z.object({
  source: z.enum(["MANUAL", "SCHEDULED"]).default("MANUAL")
});

export type SavedSearchFilters = z.infer<typeof savedSearchFiltersSchema>;

// ⚠️ SENIOR NOTE: Validating persisted filter JSON up front is cheaper than letting bad data poison background jobs later.

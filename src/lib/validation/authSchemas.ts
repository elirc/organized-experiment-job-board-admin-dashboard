/**
 * What this file does: Validates sign-in requests before auth logic runs.
 * What calls it: src/app/api/auth/session/route.ts.
 * What it calls: Shared primitives from src/lib/validation/commonSchemas.ts and zod.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * letting auth services normalize malformed emails instead of rejecting bad input at the boundary.
 */

import { z } from "zod";

import { trimmedStringSchema } from "@/lib/validation/commonSchemas";

export const signInSchema = z.object({
  email: trimmedStringSchema.email()
});

// ⚠️ SENIOR NOTE: Authentication endpoints are abuse magnets; keeping the accepted shape tiny reduces attack surface.

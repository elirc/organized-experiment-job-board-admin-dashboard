/**
 * What this file does: Holds small reusable Zod primitives shared across larger request schemas.
 * What calls it: Validation modules under src/lib/validation.
 * What it calls: zod.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * inlining slightly different copies of the same field rules until APIs disagree about valid input.
 */

import { z } from "zod";

export const cuidSchema = z.string().min(1);
export const trimmedStringSchema = z.string().trim().min(1);
export const optionalTextSchema = z.string().trim().max(1000).optional();

// ⚠️ SENIOR NOTE: Shared primitives prevent subtle drift like one route trimming input while another route preserves invalid whitespace.

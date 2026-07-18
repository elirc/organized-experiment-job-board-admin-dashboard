/**
 * What this file does: Creates a moderation flag on a job posting.
 * What calls it: src/hooks/useAdminJobPostings.ts from src/components/admin/AdminJobPostingsPanel.tsx.
 * What it calls: src/lib/auth/guards.ts, src/lib/validation/jobPostingSchemas.ts, and src/services/moderationService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * creating the child flag without deciding how the parent posting state should react.
 */

import { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { moderationFlagCreateSchema } from "@/lib/validation/jobPostingSchemas";
import { moderationService } from "@/services/moderationService";

export async function POST(
  request: NextRequest,
  context: { params: { jobPostingId: string } }
) {
  return handleRoute(async () => {
    const sessionUser = await requirePermission(request, "moderationManage");
    const body = moderationFlagCreateSchema.parse(await request.json());
    // ⚠️ SENIOR NOTE: Parent-state consequences belong in the moderation service, not in the route.
    const moderationFlag = await moderationService.createFlag(
      context.params.jobPostingId,
      body,
      sessionUser
    );

    return jsonOk({ moderationFlag }, 201);
  });
}

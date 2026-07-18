/**
 * What this file does: Resolves one moderation flag under a specific job posting.
 * What calls it: src/hooks/useAdminJobPostings.ts from src/components/admin/ModerationQueuePanel.tsx.
 * What it calls: src/lib/auth/guards.ts, src/lib/validation/jobPostingSchemas.ts, and src/services/moderationService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * resolving by flag id alone and forgetting to verify the parent job id in the path.
 */

import { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { moderationFlagResolveSchema } from "@/lib/validation/jobPostingSchemas";
import { moderationService } from "@/services/moderationService";

export async function POST(
  request: NextRequest,
  context: { params: { jobPostingId: string; flagId: string } }
) {
  return handleRoute(async () => {
    const sessionUser = await requirePermission(request, "moderationManage");
    const body = moderationFlagResolveSchema.parse(await request.json());
    // ⚠️ SENIOR NOTE: The nested route shape is part of the security model because the service verifies parent-child ownership.
    const moderationFlag = await moderationService.resolveFlag(
      context.params.jobPostingId,
      context.params.flagId,
      body.resolutionNote,
      sessionUser
    );

    return jsonOk({ moderationFlag });
  });
}

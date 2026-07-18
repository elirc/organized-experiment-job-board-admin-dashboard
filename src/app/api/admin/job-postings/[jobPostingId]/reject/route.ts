/**
 * What this file does: Rejects a reviewable job posting with a required reason.
 * What calls it: src/hooks/useAdminJobPostings.ts from src/components/admin/AdminJobPostingsPanel.tsx.
 * What it calls: src/lib/auth/guards.ts, src/lib/validation/jobPostingSchemas.ts, and src/services/jobPostingService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * treating rejection reason as optional and losing explainability for employers and internal reviewers.
 */

import { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { rejectJobPostingSchema } from "@/lib/validation/jobPostingSchemas";
import { jobPostingService } from "@/services/jobPostingService";

export async function POST(
  request: NextRequest,
  context: { params: { jobPostingId: string } }
) {
  return handleRoute(async () => {
    const sessionUser = await requirePermission(request, "adminJobsReview");
    const body = rejectJobPostingSchema.parse(await request.json());
    // ⚠️ SENIOR NOTE: Rejection reason is validated at the edge so service code can assume it is present and non-empty.
    const jobPosting = await jobPostingService.rejectJobPosting(
      context.params.jobPostingId,
      body.rejectionReason,
      sessionUser
    );

    return jsonOk({ jobPosting });
  });
}

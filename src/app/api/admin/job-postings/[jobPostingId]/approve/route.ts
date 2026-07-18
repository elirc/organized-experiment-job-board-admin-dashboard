/**
 * What this file does: Approves a reviewable job posting.
 * What calls it: src/hooks/useAdminJobPostings.ts from src/components/admin/AdminJobPostingsPanel.tsx.
 * What it calls: src/lib/auth/guards.ts, src/lib/validation/jobPostingSchemas.ts, and src/services/jobPostingService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * updating the posting directly from the route instead of sending the transition through the service layer.
 */

import { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { approveJobPostingSchema } from "@/lib/validation/jobPostingSchemas";
import { jobPostingService } from "@/services/jobPostingService";

export async function POST(
  request: NextRequest,
  context: { params: { jobPostingId: string } }
) {
  return handleRoute(async () => {
    const sessionUser = await requirePermission(request, "adminJobsReview");
    approveJobPostingSchema.parse(await request.json());
    // ⚠️ SENIOR NOTE: Validation still runs on seemingly empty approval payloads so the request shape can evolve safely later.
    const jobPosting = await jobPostingService.approveJobPosting(
      context.params.jobPostingId,
      sessionUser
    );

    return jsonOk({ jobPosting });
  });
}

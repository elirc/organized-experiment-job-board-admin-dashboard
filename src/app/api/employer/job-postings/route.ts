/**
 * What this file does: Accepts employer job posting submissions into the admin review queue.
 * What calls it: src/components/admin/EmployerSubmissionPanel.tsx via src/lib/http/api-client.ts.
 * What it calls: src/lib/auth/guards.ts, src/lib/validation/jobPostingSchemas.ts, and src/services/jobPostingService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * checking only the role and forgetting that employer writes also require organization ownership.
 */

import { NextRequest } from "next/server";

import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { requireEmployerMembership } from "@/lib/auth/guards";
import { employerJobPostingCreateSchema } from "@/lib/validation/jobPostingSchemas";
import { jobPostingService } from "@/services/jobPostingService";

export async function POST(request: NextRequest) {
  return handleRoute(async () => {
    const sessionUser = await requireEmployerMembership(request);
    const body = employerJobPostingCreateSchema.parse(await request.json());
    // ⚠️ SENIOR NOTE: This route passes through the organization id from the session so the service can create an owned record instead of an orphan.
    const created = await jobPostingService.submitEmployerJobPosting(body, {
      ...sessionUser,
      organizationId: sessionUser.organizationId
    });

    return jsonOk({ jobPosting: created }, 201);
  });
}

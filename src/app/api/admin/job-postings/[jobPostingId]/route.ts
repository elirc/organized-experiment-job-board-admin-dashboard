/**
 * What this file does: Returns one job posting with moderation context for the admin UI.
 * What calls it: This is available for detail views and debug flows from the admin surface.
 * What it calls: src/lib/auth/guards.ts and src/repositories/jobPostingRepository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * fetching child moderation data in a second query even though the repository already owns the include shape.
 */

import { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { ApiError } from "@/lib/http/api-error";
import { jobPostingRepository } from "@/repositories/jobPostingRepository";

export async function GET(
  request: NextRequest,
  context: { params: { jobPostingId: string } }
) {
  return handleRoute(async () => {
    await requirePermission(request, "adminJobsRead");
    // ⚠️ SENIOR NOTE: This route is intentionally read-only; review mutations live in dedicated endpoints so transitions stay explicit.
    const posting = await jobPostingRepository.findById(context.params.jobPostingId);

    if (!posting) {
      throw new ApiError(404, "Job posting not found");
    }

    return jsonOk({ jobPosting: posting });
  });
}

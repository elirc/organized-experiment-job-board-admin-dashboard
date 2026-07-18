/**
 * What this file does: Lists the admin job posting queue plus summary counts.
 * What calls it: src/hooks/useAdminJobPostings.ts.
 * What it calls: src/lib/auth/guards.ts, src/lib/http/parse-job-posting-filters.ts, and src/services/jobPostingService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * letting pages query the database directly instead of keeping the queue read behind one route and service boundary.
 */

import { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { parseJobPostingFilters } from "@/lib/http/parse-job-posting-filters";
import { jobPostingService } from "@/services/jobPostingService";

export async function GET(request: NextRequest) {
  return handleRoute(async () => {
    await requirePermission(request, "adminJobsRead");
    const filters = parseJobPostingFilters(request.nextUrl.searchParams);
    // ⚠️ SENIOR NOTE: Summary and list reads happen together so the dashboard stays consistent for the same filter request.
    const [jobPostings, summary] = await Promise.all([
      jobPostingService.listAdminJobPostings(filters),
      jobPostingService.getAdminSummary()
    ]);

    return jsonOk({
      filters,
      summary,
      jobPostings
    });
  });
}

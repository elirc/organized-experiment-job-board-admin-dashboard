/**
 * What this file does: Lists the open moderation queue for internal staff.
 * What calls it: src/hooks/useAdminJobPostings.ts.
 * What it calls: src/lib/auth/guards.ts and src/services/moderationService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * exposing moderation data through the job queue route until filters and payload shape become muddled.
 */

import { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { moderationService } from "@/services/moderationService";

export async function GET(request: NextRequest) {
  return handleRoute(async () => {
    await requirePermission(request, "adminJobsRead");
    // ⚠️ SENIOR NOTE: Queue reads are separated from posting reads so moderation payloads can evolve independently.
    const moderationQueue = await moderationService.listModerationQueue();

    return jsonOk({ moderationQueue });
  });
}

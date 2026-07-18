/**
 * What this file does: Runs one owner-scoped saved search and records an execution snapshot.
 * What calls it: src/hooks/useSavedSearches.ts.
 * What it calls: src/lib/auth/guards.ts, src/lib/validation/savedSearchSchemas.ts, and src/services/savedSearchService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * reading persisted filter JSON from storage and executing it without re-validation.
 */

import { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { runSavedSearchSchema } from "@/lib/validation/savedSearchSchemas";
import { savedSearchService } from "@/services/savedSearchService";

export async function POST(
  request: NextRequest,
  context: { params: { savedSearchId: string } }
) {
  return handleRoute(async () => {
    const sessionUser = await requirePermission(request, "savedSearchManage");
    const body = runSavedSearchSchema.parse(await request.json());
    // ⚠️ SENIOR NOTE: Manual and scheduled runs share the same service path so search execution logic does not fork.
    const run = await savedSearchService.runByOwner(
      context.params.savedSearchId,
      sessionUser,
      body.source
    );

    return jsonOk(run);
  });
}

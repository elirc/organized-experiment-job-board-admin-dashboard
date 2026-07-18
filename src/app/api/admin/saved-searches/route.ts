/**
 * What this file does: Lists and creates owner-scoped saved searches.
 * What calls it: src/hooks/useSavedSearches.ts.
 * What it calls: src/lib/auth/guards.ts, src/lib/validation/savedSearchSchemas.ts, and src/services/savedSearchService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * thinking saved searches are harmless and forgetting that they still need auth and ownership enforcement.
 */

import { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { createSavedSearchSchema } from "@/lib/validation/savedSearchSchemas";
import { savedSearchService } from "@/services/savedSearchService";

export async function GET(request: NextRequest) {
  return handleRoute(async () => {
    const sessionUser = await requirePermission(request, "savedSearchManage");
    // ⚠️ SENIOR NOTE: Reads are owner-scoped in the service even though this route already knows the current user.
    const savedSearches = await savedSearchService.listByOwner(sessionUser.id);

    return jsonOk({ savedSearches });
  });
}

export async function POST(request: NextRequest) {
  return handleRoute(async () => {
    const sessionUser = await requirePermission(request, "savedSearchManage");
    const payload = createSavedSearchSchema.parse(await request.json());
    const savedSearch = await savedSearchService.create(payload, sessionUser);

    return jsonOk({ savedSearch }, 201);
  });
}

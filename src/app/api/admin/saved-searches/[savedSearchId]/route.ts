/**
 * What this file does: Updates or deletes one owner-scoped saved search.
 * What calls it: src/hooks/useSavedSearches.ts.
 * What it calls: src/lib/auth/guards.ts, src/lib/validation/savedSearchSchemas.ts, and src/services/savedSearchService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * updating by id and forgetting to scope the write to the current owner.
 */

import { NextRequest } from "next/server";

import { requirePermission } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { updateSavedSearchSchema } from "@/lib/validation/savedSearchSchemas";
import { savedSearchService } from "@/services/savedSearchService";

export async function PATCH(
  request: NextRequest,
  context: { params: { savedSearchId: string } }
) {
  return handleRoute(async () => {
    const sessionUser = await requirePermission(request, "savedSearchManage");
    const payload = updateSavedSearchSchema.parse(await request.json());
    // ⚠️ SENIOR NOTE: Partial updates are still re-validated before owner-scoped persistence.
    const savedSearch = await savedSearchService.update(
      context.params.savedSearchId,
      payload,
      sessionUser
    );

    return jsonOk({ savedSearch });
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: { savedSearchId: string } }
) {
  return handleRoute(async () => {
    const sessionUser = await requirePermission(request, "savedSearchManage");
    const result = await savedSearchService.delete(context.params.savedSearchId, sessionUser);

    return jsonOk(result);
  });
}

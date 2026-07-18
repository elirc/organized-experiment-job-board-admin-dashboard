/**
 * What this file does: Triggers the internal saved search digest batch path.
 * What calls it: Internal schedulers or operators with the shared job token.
 * What it calls: src/lib/auth/guards.ts and src/jobs/runSavedSearchDigests.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * exposing batch execution on a public route without a dedicated internal credential.
 */

import { NextRequest } from "next/server";

import { requireInternalJobToken } from "@/lib/auth/guards";
import { handleRoute, jsonOk } from "@/lib/http/handle-route";
import { runSavedSearchDigests } from "@/jobs/runSavedSearchDigests";

export async function POST(request: NextRequest) {
  return handleRoute(async () => {
    // ⚠️ SENIOR NOTE: Batch routes need their own credential boundary because browser sessions are the wrong auth model for schedulers.
    requireInternalJobToken(request);
    const results = await runSavedSearchDigests();

    return jsonOk({ results });
  });
}

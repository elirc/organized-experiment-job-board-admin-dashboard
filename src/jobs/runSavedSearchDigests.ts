/**
 * What this file does: Provides a narrow entry point for scheduled saved search digest runs.
 * What calls it: src/app/api/internal/saved-search-digests/run/route.ts.
 * What it calls: src/services/savedSearchService.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * burying batch-job logic inside a route file instead of keeping it callable and testable.
 */

import { savedSearchService } from "@/services/savedSearchService";

export async function runSavedSearchDigests() {
  return savedSearchService.runScheduledDigests();
}

// ⚠️ SENIOR NOTE: Background entry points should stay tiny so operational code paths can be reused outside HTTP.

/**
 * What this file does: Parses URL search params into the validated admin filter shape.
 * What calls it: src/app/api/admin/job-postings/route.ts.
 * What it calls: src/lib/validation/jobPostingSchemas.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * accepting comma-delimited strings without normalizing empty items, which creates misleading filters.
 */

import { adminJobPostingFilterSchema } from "@/lib/validation/jobPostingSchemas";

function splitCsv(value: string | null) {
  if (!value) {
    return undefined;
  }

  const items = value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return items.length ? items : undefined;
}

export function parseJobPostingFilters(searchParams: URLSearchParams) {
  return adminJobPostingFilterSchema.parse({
    query: searchParams.get("query") ?? undefined,
    statuses: splitCsv(searchParams.get("statuses")),
    organizationId: searchParams.get("organizationId") ?? undefined,
    location: searchParams.get("location") ?? undefined,
    employmentTypes: splitCsv(searchParams.get("employmentTypes")),
    hasOpenFlags:
      searchParams.get("hasOpenFlags") === null
        ? undefined
        : searchParams.get("hasOpenFlags") === "true"
  });
}

// ⚠️ SENIOR NOTE: Query parsing belongs in one helper so every admin read path interprets filters the same way.

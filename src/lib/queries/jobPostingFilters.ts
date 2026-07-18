/**
 * What this file does: Translates validated filter objects into Prisma where clauses for job posting reads.
 * What calls it: src/repositories/jobPostingRepository.ts and src/services/savedSearchService.ts.
 * What it calls: Prisma types from @prisma/client.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * mixing validation and query building together until both become hard to review and test.
 */

import type { Prisma } from "@prisma/client";

import type { AdminJobPostingFilters } from "@/lib/validation/jobPostingSchemas";

export function buildJobPostingWhereClause(filters: AdminJobPostingFilters = {}) {
  const where: Prisma.JobPostingWhereInput = {};

  if (filters.query) {
    where.OR = [
      { title: { contains: filters.query, mode: "insensitive" } },
      { description: { contains: filters.query, mode: "insensitive" } },
      { location: { contains: filters.query, mode: "insensitive" } }
    ];
  }

  if (filters.statuses?.length) {
    where.status = { in: filters.statuses };
  }

  if (filters.organizationId) {
    where.organizationId = filters.organizationId;
  }

  if (filters.location) {
    where.location = {
      contains: filters.location,
      mode: "insensitive"
    };
  }

  if (filters.employmentTypes?.length) {
    where.employmentType = { in: filters.employmentTypes };
  }

  if (filters.hasOpenFlags !== undefined) {
    where.moderationFlags = filters.hasOpenFlags
      ? { some: { status: "OPEN" } }
      : { none: { status: "OPEN" } };
  }

  return where;
}

// ⚠️ SENIOR NOTE: Centralized filter translation is where you prevent accidental broad queries from slipping into production.

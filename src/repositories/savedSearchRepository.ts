/**
 * What this file does: Stores per-user saved searches and their execution history.
 * What calls it: src/services/savedSearchService.ts and src/jobs/runSavedSearchDigests.ts.
 * What it calls: src/lib/db/prisma.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * updating or deleting saved searches by id alone without verifying ownership.
 */

import { prisma } from "@/lib/db/prisma";

export const savedSearchRepository = {
  listByOwner(ownerId: string) {
    return prisma.savedSearch.findMany({
      where: { ownerId },
      include: {
        runs: {
          orderBy: {
            createdAt: "desc"
          },
          take: 3
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });
  },

  findByIdAndOwner(id: string, ownerId: string) {
    return prisma.savedSearch.findFirst({
      where: {
        id,
        ownerId
      },
      include: {
        owner: true,
        runs: {
          orderBy: {
            createdAt: "desc"
          },
          take: 5
        }
      }
    });
  },

  listAllWithOwners() {
    return prisma.savedSearch.findMany({
      include: {
        owner: true
      }
    });
  },

  create(input: {
    ownerId: string;
    name: string;
    scope: "JOB_POSTINGS" | "MODERATION_QUEUE";
    filters: Record<string, unknown>;
  }) {
    return prisma.savedSearch.create({
      data: input
    });
  },

  updateByOwner(
    id: string,
    ownerId: string,
    input: Partial<{
      name: string;
      scope: "JOB_POSTINGS" | "MODERATION_QUEUE";
      filters: Record<string, unknown>;
      lastRunAt: Date;
      lastMatchCount: number;
    }>
  ) {
    return prisma.savedSearch.updateMany({
      where: {
        id,
        ownerId
      },
      data: input
    });
  },

  deleteByOwner(id: string, ownerId: string) {
    return prisma.savedSearch.deleteMany({
      where: {
        id,
        ownerId
      }
    });
  },

  createRun(input: {
    savedSearchId: string;
    triggeredById?: string;
    source: "MANUAL" | "SCHEDULED";
    matchCount: number;
    snapshot: Record<string, unknown>;
  }) {
    return prisma.savedSearchRun.create({
      data: input
    });
  }
};

// ⚠️ SENIOR NOTE: Owner-scoped updates are just as important as owner-scoped reads; both are authorization boundaries.

/**
 * What this file does: Persists moderation flags and the admin moderation queue.
 * What calls it: src/services/moderationService.ts and src/services/savedSearchService.ts.
 * What it calls: src/lib/db/prisma.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * resolving flags without confirming they still belong to the intended parent job posting.
 */

import { prisma } from "@/lib/db/prisma";

export const moderationFlagRepository = {
  create(input: {
    jobPostingId: string;
    raisedById?: string;
    reason: "SPAM" | "FRAUD" | "POLICY" | "QUALITY" | "DUPLICATE" | "OTHER";
    note: string;
  }) {
    return prisma.moderationFlag.create({
      data: input
    });
  },

  findOpenByIdAndJob(flagId: string, jobPostingId: string) {
    return prisma.moderationFlag.findFirst({
      where: {
        id: flagId,
        jobPostingId,
        status: "OPEN"
      }
    });
  },

  resolve(input: { id: string; resolvedById: string; resolutionNote: string }) {
    return prisma.moderationFlag.update({
      where: { id: input.id },
      data: {
        status: "RESOLVED",
        resolvedById: input.resolvedById,
        resolutionNote: input.resolutionNote,
        resolvedAt: new Date()
      }
    });
  },

  countOpenByJobPosting(jobPostingId: string) {
    return prisma.moderationFlag.count({
      where: {
        jobPostingId,
        status: "OPEN"
      }
    });
  },

  listQueue() {
    return prisma.moderationFlag.findMany({
      where: {
        status: "OPEN"
      },
      include: {
        jobPosting: {
          include: {
            organization: true,
            submittedBy: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });
  }
};

// ⚠️ SENIOR NOTE: Child-entity authorization has to re-check the parent id, or attackers can resolve unrelated flags by guessing ids.

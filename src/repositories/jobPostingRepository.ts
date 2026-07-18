/**
 * What this file does: Owns all database reads and writes for job postings and admin queue metrics.
 * What calls it: src/services/jobPostingService.ts and src/services/savedSearchService.ts.
 * What it calls: src/lib/db/prisma.ts and src/lib/queries/jobPostingFilters.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * issuing ad hoc Prisma queries from service files until ownership and scoping rules become invisible.
 */

import { prisma } from "@/lib/db/prisma";
import { buildJobPostingWhereClause } from "@/lib/queries/jobPostingFilters";
import type { AdminJobPostingFilters } from "@/lib/validation/jobPostingSchemas";

const adminInclude = {
  organization: true,
  submittedBy: true,
  reviewedBy: true,
  moderationFlags: {
    where: {
      status: "OPEN"
    },
    orderBy: {
      createdAt: "desc" as const
    }
  }
};

export const jobPostingRepository = {
  createSubmittedJobPosting(input: {
    organizationId: string;
    submittedById: string;
    title: string;
    description: string;
    location: string;
    employmentType: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "TEMPORARY" | "INTERN";
    salaryMin?: number;
    salaryMax?: number;
  }) {
    return prisma.jobPosting.create({
      data: {
        ...input,
        status: "SUBMITTED",
        submittedAt: new Date()
      },
      include: adminInclude
    });
  },

  findById(id: string) {
    return prisma.jobPosting.findUnique({
      where: { id },
      include: {
        ...adminInclude,
        moderationFlags: {
          orderBy: {
            createdAt: "desc"
          }
        }
      }
    });
  },

  findByIdForOrganization(id: string, organizationId: string) {
    // Explicit ownership scoping lives here so future employer routes cannot forget the filter.
    return prisma.jobPosting.findFirst({
      where: {
        id,
        organizationId
      },
      include: adminInclude
    });
  },

  listForAdmin(filters: AdminJobPostingFilters = {}) {
    return prisma.jobPosting.findMany({
      where: buildJobPostingWhereClause(filters),
      include: adminInclude,
      orderBy: [
        { submittedAt: "desc" },
        { createdAt: "desc" }
      ]
    });
  },

  updateReview(input: {
    id: string;
    status: "APPROVED" | "REJECTED" | "FLAGGED";
    reviewedById: string;
    rejectionReason?: string | null;
  }) {
    return prisma.jobPosting.update({
      where: { id: input.id },
      data: {
        status: input.status,
        reviewedById: input.reviewedById,
        reviewedAt: new Date(),
        rejectionReason: input.rejectionReason ?? null
      },
      include: adminInclude
    });
  },

  getAdminSummary() {
    return prisma.jobPosting.groupBy({
      by: ["status"],
      _count: {
        _all: true
      }
    });
  }
};

// ⚠️ SENIOR NOTE: The organization-scoped lookup is a data leak boundary; dropping organizationId here would expose other employers' postings.

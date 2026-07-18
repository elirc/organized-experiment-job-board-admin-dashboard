/**
 * What this file does: Owns job posting workflow rules for submission, listing, approval, and rejection.
 * What calls it: Job posting routes under src/app/api/admin and src/app/api/employer.
 * What it calls: jobPostingRepository, auditLogRepository, and ApiError.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * letting routes change status directly instead of funneling transitions through a single service.
 */

import { ApiError } from "@/lib/http/api-error";
import type { SessionUser } from "@/types/domain";
import type {
  AdminJobPostingFilters,
  EmployerJobPostingCreateInput
} from "@/lib/validation/jobPostingSchemas";
import { jobPostingRepository } from "@/repositories/jobPostingRepository";
import { auditLogRepository } from "@/repositories/auditLogRepository";

const reviewableStatuses = new Set(["SUBMITTED", "FLAGGED"]);

export type JobPostingServiceDeps = {
  jobPostingRepository: Pick<
    typeof jobPostingRepository,
    | "createSubmittedJobPosting"
    | "listForAdmin"
    | "findById"
    | "findByIdForOrganization"
    | "updateReview"
    | "getAdminSummary"
  >;
  auditLogRepository: Pick<typeof auditLogRepository, "create">;
};

const defaultDeps: JobPostingServiceDeps = {
  jobPostingRepository,
  auditLogRepository
};

export function createJobPostingService(deps: JobPostingServiceDeps = defaultDeps) {
  return {
    async submitEmployerJobPosting(
      input: EmployerJobPostingCreateInput,
      actor: SessionUser & { organizationId: string }
    ) {
      const created = await deps.jobPostingRepository.createSubmittedJobPosting({
        organizationId: actor.organizationId,
        submittedById: actor.id,
        title: input.title,
        description: input.description,
        location: input.location,
        employmentType: input.employmentType,
        salaryMin: input.salaryMin,
        salaryMax: input.salaryMax
      });

      await deps.auditLogRepository.create({
        actorId: actor.id,
        action: "JOB_POSTING_SUBMITTED",
        entityType: "jobPosting",
        entityId: created.id,
        metadata: {
          organizationId: actor.organizationId
        }
      });

      return created;
    },

    listAdminJobPostings(filters: AdminJobPostingFilters = {}) {
      return deps.jobPostingRepository.listForAdmin(filters);
    },

    getAdminSummary() {
      return deps.jobPostingRepository.getAdminSummary();
    },

    async getEmployerJobPosting(id: string, organizationId: string) {
      const posting = await deps.jobPostingRepository.findByIdForOrganization(id, organizationId);

      if (!posting) {
        throw new ApiError(404, "Job posting not found");
      }

      return posting;
    },

    async approveJobPosting(id: string, reviewer: SessionUser) {
      const posting = await deps.jobPostingRepository.findById(id);

      if (!posting) {
        throw new ApiError(404, "Job posting not found");
      }

      if (!reviewableStatuses.has(posting.status)) {
        throw new ApiError(409, `Job posting in status ${posting.status} cannot be approved`);
      }

      const updated = await deps.jobPostingRepository.updateReview({
        id,
        status: "APPROVED",
        reviewedById: reviewer.id,
        rejectionReason: null
      });

      await deps.auditLogRepository.create({
        actorId: reviewer.id,
        action: "JOB_POSTING_APPROVED",
        entityType: "jobPosting",
        entityId: id,
        metadata: {
          previousStatus: posting.status
        }
      });

      return updated;
    },

    async rejectJobPosting(id: string, rejectionReason: string, reviewer: SessionUser) {
      const posting = await deps.jobPostingRepository.findById(id);

      if (!posting) {
        throw new ApiError(404, "Job posting not found");
      }

      if (!reviewableStatuses.has(posting.status)) {
        throw new ApiError(409, `Job posting in status ${posting.status} cannot be rejected`);
      }

      const updated = await deps.jobPostingRepository.updateReview({
        id,
        status: "REJECTED",
        reviewedById: reviewer.id,
        rejectionReason
      });

      await deps.auditLogRepository.create({
        actorId: reviewer.id,
        action: "JOB_POSTING_REJECTED",
        entityType: "jobPosting",
        entityId: id,
        metadata: {
          previousStatus: posting.status
        }
      });

      return updated;
    }
  };
}

export const jobPostingService = createJobPostingService();

// ⚠️ SENIOR NOTE: Workflow transitions must be guarded here, or one forgotten route will bypass the state machine.

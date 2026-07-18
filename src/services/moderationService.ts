/**
 * What this file does: Owns moderation flag creation and resolution rules for job postings.
 * What calls it: Moderation-related routes under src/app/api/admin/job-postings.
 * What it calls: moderationFlagRepository, jobPostingRepository, and auditLogRepository.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * updating the flag and the parent job separately without defining which status wins.
 */

import { ApiError } from "@/lib/http/api-error";
import type { SessionUser } from "@/types/domain";
import { moderationFlagRepository } from "@/repositories/moderationFlagRepository";
import { jobPostingRepository } from "@/repositories/jobPostingRepository";
import { auditLogRepository } from "@/repositories/auditLogRepository";

export const moderationService = {
  async createFlag(
    jobPostingId: string,
    input: {
      reason: "SPAM" | "FRAUD" | "POLICY" | "QUALITY" | "DUPLICATE" | "OTHER";
      note: string;
    },
    actor: SessionUser
  ) {
    const posting = await jobPostingRepository.findById(jobPostingId);

    if (!posting) {
      throw new ApiError(404, "Job posting not found");
    }

    const flag = await moderationFlagRepository.create({
      jobPostingId,
      raisedById: actor.id,
      reason: input.reason,
      note: input.note
    });

    if (posting.status !== "REJECTED" && posting.status !== "ARCHIVED") {
      // Flagging is treated as a review-hold state so approval/rejection must happen explicitly afterward.
      await jobPostingRepository.updateReview({
        id: jobPostingId,
        status: "FLAGGED",
        reviewedById: actor.id,
        rejectionReason: posting.rejectionReason
      });
    }

    await auditLogRepository.create({
      actorId: actor.id,
      action: "MODERATION_FLAG_CREATED",
      entityType: "moderationFlag",
      entityId: flag.id,
      metadata: {
        jobPostingId,
        reason: input.reason
      }
    });

    return flag;
  },

  async resolveFlag(
    jobPostingId: string,
    flagId: string,
    resolutionNote: string,
    actor: SessionUser
  ) {
    const flag = await moderationFlagRepository.findOpenByIdAndJob(flagId, jobPostingId);

    if (!flag) {
      throw new ApiError(404, "Open moderation flag not found");
    }

    const updated = await moderationFlagRepository.resolve({
      id: flagId,
      resolvedById: actor.id,
      resolutionNote
    });

    await auditLogRepository.create({
      actorId: actor.id,
      action: "MODERATION_FLAG_RESOLVED",
      entityType: "moderationFlag",
      entityId: flagId,
      metadata: {
        jobPostingId
      }
    });

    return updated;
  },

  listModerationQueue() {
    return moderationFlagRepository.listQueue();
  }
};

// ⚠️ SENIOR NOTE: Resolution does not silently restore the parent posting; otherwise flags could be cleared without a deliberate review decision.

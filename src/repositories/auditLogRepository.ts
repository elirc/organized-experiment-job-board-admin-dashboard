/**
 * What this file does: Writes audit records for privileged actions and background jobs.
 * What calls it: Auth, job posting, moderation, and saved search services.
 * What it calls: src/lib/db/prisma.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * treating audit logging as optional, then losing the ability to explain who changed what.
 */

import { prisma } from "@/lib/db/prisma";

export const auditLogRepository = {
  create(input: {
    actorId?: string;
    action:
      | "SESSION_CREATED"
      | "JOB_POSTING_CREATED"
      | "JOB_POSTING_SUBMITTED"
      | "JOB_POSTING_APPROVED"
      | "JOB_POSTING_REJECTED"
      | "MODERATION_FLAG_CREATED"
      | "MODERATION_FLAG_RESOLVED"
      | "SAVED_SEARCH_CREATED"
      | "SAVED_SEARCH_UPDATED"
      | "SAVED_SEARCH_DELETED"
      | "SAVED_SEARCH_RUN";
    entityType: string;
    entityId: string;
    metadata?: Record<string, unknown>;
  }) {
    return prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: input.metadata
      }
    });
  }
};

// ⚠️ SENIOR NOTE: Audit trails are only useful if they are written from the same service boundary that owns the state change.

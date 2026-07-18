/**
 * What this file does: Owns saved search CRUD and execution, including scheduled digest runs.
 * What calls it: Saved search API routes and src/jobs/runSavedSearchDigests.ts.
 * What it calls: savedSearchRepository, jobPostingRepository, moderationFlagRepository, auditLogRepository, and validation schemas.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * reading saved filters from the database and trusting them without re-validation.
 */

import { ApiError } from "@/lib/http/api-error";
import { savedSearchRepository } from "@/repositories/savedSearchRepository";
import { jobPostingRepository } from "@/repositories/jobPostingRepository";
import { moderationFlagRepository } from "@/repositories/moderationFlagRepository";
import { auditLogRepository } from "@/repositories/auditLogRepository";
import {
  createSavedSearchSchema,
  savedSearchFiltersSchema,
  type SavedSearchFilters
} from "@/lib/validation/savedSearchSchemas";
import type { SessionUser } from "@/types/domain";

function coerceFiltersForScope(
  scope: "JOB_POSTINGS" | "MODERATION_QUEUE",
  filters: SavedSearchFilters
) {
  if (scope === "MODERATION_QUEUE") {
    return {
      ...filters,
      hasOpenFlags: true
    };
  }

  return filters;
}

export const savedSearchService = {
  listByOwner(ownerId: string) {
    return savedSearchRepository.listByOwner(ownerId);
  },

  async create(input: unknown, actor: SessionUser) {
    const parsed = createSavedSearchSchema.parse(input);

    const created = await savedSearchRepository.create({
      ownerId: actor.id,
      name: parsed.name,
      scope: parsed.scope,
      filters: parsed.filters
    });

    await auditLogRepository.create({
      actorId: actor.id,
      action: "SAVED_SEARCH_CREATED",
      entityType: "savedSearch",
      entityId: created.id,
      metadata: {
        scope: parsed.scope
      }
    });

    return created;
  },

  async update(
    id: string,
    input: Partial<{
      name: string;
      scope: "JOB_POSTINGS" | "MODERATION_QUEUE";
      filters: SavedSearchFilters;
    }>,
    actor: SessionUser
  ) {
    const existing = await savedSearchRepository.findByIdAndOwner(id, actor.id);

    if (!existing) {
      throw new ApiError(404, "Saved search not found");
    }

    const nextFilters = input.filters
      ? savedSearchFiltersSchema.parse(input.filters)
      : (existing.filters as SavedSearchFilters);

    await savedSearchRepository.updateByOwner(id, actor.id, {
      name: input.name ?? existing.name,
      scope: input.scope ?? existing.scope,
      filters: nextFilters
    });

    await auditLogRepository.create({
      actorId: actor.id,
      action: "SAVED_SEARCH_UPDATED",
      entityType: "savedSearch",
      entityId: id
    });

    return savedSearchRepository.findByIdAndOwner(id, actor.id);
  },

  async delete(id: string, actor: SessionUser) {
    const deleted = await savedSearchRepository.deleteByOwner(id, actor.id);

    if (deleted.count === 0) {
      throw new ApiError(404, "Saved search not found");
    }

    await auditLogRepository.create({
      actorId: actor.id,
      action: "SAVED_SEARCH_DELETED",
      entityType: "savedSearch",
      entityId: id
    });

    return { success: true };
  },

  async runByOwner(id: string, actor: SessionUser, source: "MANUAL" | "SCHEDULED" = "MANUAL") {
    const savedSearch = await savedSearchRepository.findByIdAndOwner(id, actor.id);

    if (!savedSearch) {
      throw new ApiError(404, "Saved search not found");
    }

    const filters = savedSearchFiltersSchema.parse(savedSearch.filters);
    const normalizedFilters = coerceFiltersForScope(savedSearch.scope, filters);
    const matches = await jobPostingRepository.listForAdmin(normalizedFilters);
    const queueSnapshot =
      savedSearch.scope === "MODERATION_QUEUE"
        ? await moderationFlagRepository.listQueue()
        : undefined;

    const run = await savedSearchRepository.createRun({
      savedSearchId: savedSearch.id,
      triggeredById: actor.id,
      source,
      matchCount: matches.length,
      snapshot: {
        filters: normalizedFilters,
        matchingJobPostingIds: matches.map((match) => match.id)
      }
    });

    await savedSearchRepository.updateByOwner(savedSearch.id, actor.id, {
      lastRunAt: run.createdAt,
      lastMatchCount: matches.length
    });

    await auditLogRepository.create({
      actorId: actor.id,
      action: "SAVED_SEARCH_RUN",
      entityType: "savedSearch",
      entityId: savedSearch.id,
      metadata: {
        source,
        matchCount: matches.length
      }
    });

    return {
      savedSearchId: savedSearch.id,
      runId: run.id,
      scope: savedSearch.scope,
      matchCount: matches.length,
      matches,
      moderationQueue: queueSnapshot
    };
  },

  async runScheduledDigests() {
    const savedSearches = await savedSearchRepository.listAllWithOwners();
    const results = [];

    for (const savedSearch of savedSearches) {
      const filters = savedSearchFiltersSchema.parse(savedSearch.filters);
      const normalizedFilters = coerceFiltersForScope(savedSearch.scope, filters);
      const matches = await jobPostingRepository.listForAdmin(normalizedFilters);

      await savedSearchRepository.createRun({
        savedSearchId: savedSearch.id,
        triggeredById: savedSearch.ownerId,
        source: "SCHEDULED",
        matchCount: matches.length,
        snapshot: {
          filters: normalizedFilters,
          matchingJobPostingIds: matches.map((match) => match.id)
        }
      });

      await savedSearchRepository.updateByOwner(savedSearch.id, savedSearch.ownerId, {
        lastRunAt: new Date(),
        lastMatchCount: matches.length
      });

      results.push({
        savedSearchId: savedSearch.id,
        ownerEmail: savedSearch.owner.email,
        matchCount: matches.length
      });
    }

    return results;
  }
};

// ⚠️ SENIOR NOTE: Background execution re-validates stored JSON because persisted data can become invalid after schema changes.

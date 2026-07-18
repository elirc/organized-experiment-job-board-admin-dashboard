# Guided Reading Path

## Step 1 — `prisma/schema.prisma`
**Why read this:** It defines the entire domain vocabulary before any service code exists.
**What to look for:** The `JobPosting`, `ModerationFlag`, `SavedSearch`, `Session`, and `AuditLog` models plus the enums that drive workflow state.
**What to trace:** This schema is consumed by `src/lib/db/prisma.ts`, then by repository files such as `src/repositories/jobPostingRepository.ts`.
**What a junior would likely miss:** The workflow timestamps and actor references are not optional fluff; they are what make review actions auditable later.

## Step 2 — `src/lib/constants/permissions.ts`
**Why read this:** This is the single place where role capability is defined.
**What to look for:** The `permissions` object and `permissionMatrix`.
**What to trace:** `src/lib/auth/guards.ts` calls `roleHasPermission()`, and route files such as `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts` depend on it.
**What a junior would likely miss:** If a route bypasses this file and checks role strings directly, authorization drift starts immediately.

## Step 3 — `src/lib/auth/guards.ts`
**Why read this:** It turns session identity into reusable route guards.
**What to look for:** `requireSessionUser()`, `assertPermissionForUser()`, `requirePermission()`, and `requireEmployerMembership()`.
**What to trace:** `src/lib/auth/session.ts` feeds this file, and API handlers in `src/app/api/**/route.ts` call it before services execute.
**What a junior would likely miss:** Ownership checks are separate from role checks; `requireEmployerMembership()` exists because role alone is not enough.

## Step 4 — `src/lib/auth/session.ts`
**Why read this:** It is the narrow bridge from a cookie to a typed application user.
**What to look for:** `getRequestSessionUser()` and how it hashes the cookie token before querying storage.
**What to trace:** `src/app/api/auth/session/route.ts` writes the cookie, and `src/repositories/sessionRepository.ts` resolves it.
**What a junior would likely miss:** Expiration belongs in the repository lookup, not just in browser cookie metadata.

## Step 5 — `src/lib/validation/jobPostingSchemas.ts`
**Why read this:** It shows the request validation boundary for the core domain.
**What to look for:** `employerJobPostingCreateSchema`, `adminJobPostingFilterSchema`, and the salary `superRefine()`.
**What to trace:** Employer and admin job posting routes call these schemas before touching services.
**What a junior would likely miss:** The refinement is backend protection for every caller, not just form validation for one page.

## Step 6 — `src/repositories/jobPostingRepository.ts`
**Why read this:** It is the clearest example of the repository pattern in the project.
**What to look for:** `findByIdForOrganization()`, `listForAdmin()`, and `updateReview()`.
**What to trace:** `src/services/jobPostingService.ts` calls these methods, and `src/lib/queries/jobPostingFilters.ts` feeds `listForAdmin()`.
**What a junior would likely miss:** `findByIdForOrganization()` is a security boundary, not merely a convenience helper.

## Step 7 — `src/services/jobPostingService.ts`
**Why read this:** It owns the most important state transitions in the app.
**What to look for:** `submitEmployerJobPosting()`, `approveJobPosting()`, `rejectJobPosting()`, and the `reviewableStatuses` guard.
**What to trace:** Called by `src/app/api/employer/job-postings/route.ts` and `src/app/api/admin/job-postings/[jobPostingId]/*/route.ts`; calls `src/repositories/jobPostingRepository.ts` and `src/repositories/auditLogRepository.ts`.
**What a junior would likely miss:** The service is where status transitions belong; putting them in a route or component makes the workflow impossible to police.

## Step 8 — `src/services/moderationService.ts`
**Why read this:** It shows how child-entity workflows interact with parent entity state.
**What to look for:** `createFlag()` changing the parent posting to `FLAGGED` and `resolveFlag()` intentionally not restoring it.
**What to trace:** Called by nested moderation routes and backed by `src/repositories/moderationFlagRepository.ts`.
**What a junior would likely miss:** Resolving a child flag is not the same thing as approving the parent posting.

## Step 9 — `src/services/savedSearchService.ts`
**Why read this:** It combines owner scoping, persisted filter validation, and a small background workflow.
**What to look for:** `create()`, `runByOwner()`, `runScheduledDigests()`, and `coerceFiltersForScope()`.
**What to trace:** Called by `src/app/api/admin/saved-searches/**/route.ts` and `src/jobs/runSavedSearchDigests.ts`; calls `src/repositories/savedSearchRepository.ts` and `src/repositories/jobPostingRepository.ts`.
**What a junior would likely miss:** Persisted JSON is still untrusted data and gets re-validated before execution.

## Step 10 — `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts`
**Why read this:** It is the cleanest route example in the project.
**What to look for:** The order of operations: permission check, body validation, service call, response.
**What to trace:** Calls `src/lib/auth/guards.ts`, `src/lib/validation/jobPostingSchemas.ts`, and `src/services/jobPostingService.ts`.
**What a junior would likely miss:** Thin handlers are a design choice; if logic starts growing here, the architecture is slipping.

## Step 11 — `src/hooks/useAdminJobPostings.ts`
**Why read this:** It shows the intended frontend boundary for queue reads and review mutations.
**What to look for:** Shared invalidation after mutations and the separation between the jobs query and moderation queue query.
**What to trace:** Called by `src/components/admin/AdminJobPostingsPanel.tsx` and `src/components/admin/ModerationQueuePanel.tsx`; calls REST endpoints under `src/app/api/admin`.
**What a junior would likely miss:** Query invalidation is part of correctness, not just a UI nicety.

## Step 12 — `tests/job-posting-state-transition.test.ts`
**Why read this:** It shows how the service layer stays testable because the repository layer is injected.
**What to look for:** `createJobPostingService()` receiving fake repository functions and rejecting an invalid transition.
**What to trace:** This test targets `src/services/jobPostingService.ts` directly and depends on the error contract in `src/lib/http/api-error.ts`.
**What a junior would likely miss:** Dependency injection here is not overengineering; it is what keeps state-machine tests fast and surgical.

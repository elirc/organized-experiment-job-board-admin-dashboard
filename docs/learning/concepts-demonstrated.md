# Concepts Demonstrated

## Service layer
Where to look: `src/services/jobPostingService.ts` — `approveJobPosting()` and `rejectJobPosting()` own workflow rules instead of letting route files write status directly.
Also see: `src/services/moderationService.ts` for a second service boundary around child-entity workflows.
Risk if wrong: State transitions become scattered and one forgotten endpoint can bypass the rules.

## Repository pattern
Where to look: `src/repositories/jobPostingRepository.ts` — `findByIdForOrganization()`, `listForAdmin()`, and `updateReview()` encapsulate Prisma access.
Also see: `src/repositories/savedSearchRepository.ts` for owner-scoped read and write methods.
Risk if wrong: Query rules become invisible, duplicated, and much harder to audit for security.

## Zod validation boundary
Where to look: `src/lib/validation/jobPostingSchemas.ts` — `employerJobPostingCreateSchema` and its salary `superRefine()` reject invalid data before services run.
Also see: `src/lib/validation/savedSearchSchemas.ts` for persisted filter validation.
Risk if wrong: Services must guess whether input is trustworthy, and invalid data reaches persistence.

## Auth/session flow
Where to look: `src/app/api/auth/session/route.ts` — `POST()` validates the sign-in payload and sets the cookie after `authService.signIn()`.
Also see: `src/lib/auth/session.ts` for `getRequestSessionUser()`.
Risk if wrong: Session tokens can be mishandled, or expired cookies can become valid users.

## Role-based access control
Where to look: `src/lib/constants/permissions.ts` — `permissionMatrix` defines which roles map to which capabilities.
Also see: `src/lib/auth/guards.ts` for `assertPermissionForUser()` and `requirePermission()`.
Risk if wrong: Read-only users can gain write access or critical actions can become inaccessible.

## Status and state transitions
Where to look: `src/services/jobPostingService.ts` — `reviewableStatuses` plus `approveJobPosting()` and `rejectJobPosting()` implement the posting state machine.
Also see: `tests/job-posting-state-transition.test.ts` for the invalid transition guard.
Risk if wrong: Duplicate approvals, invalid retries, and contradictory review states reach production.

## Audit logging
Where to look: `src/repositories/auditLogRepository.ts` — `create()` is called immediately after state changes from services.
Also see: `src/services/moderationService.ts` and `src/services/savedSearchService.ts` for concrete audit writes.
Risk if wrong: Operational and security investigations lose the source of truth for who changed what.

## Background job design
Where to look: `src/jobs/runSavedSearchDigests.ts` — `runSavedSearchDigests()` is a tiny entry point that delegates to `savedSearchService.runScheduledDigests()`.
Also see: `src/app/api/internal/saved-search-digests/run/route.ts` for the internal HTTP trigger.
Risk if wrong: Batch logic gets trapped inside routes and becomes hard to test or schedule elsewhere.

## Ownership scoping
Where to look: `src/repositories/jobPostingRepository.ts` — `findByIdForOrganization()` uses both `id` and `organizationId`.
Also see: `src/services/jobPostingService.ts` — `getEmployerJobPosting()` depends on that scoped repository call.
Risk if wrong: One employer can read another employer's job posting.

## Multi-tenancy readiness without full multi-tenancy
Where to look: `docs/architecture/auth-and-permissions.md` — the “What would change to add true multi-tenancy” section explains the extension path using the current `SessionUser` and repository boundaries.
Also see: `src/types/domain.ts` for the current session shape and `src/lib/auth/guards.ts` for the current role model.
Risk if wrong: A future tenant migration would require rewriting services instead of layering scoping into existing boundaries.

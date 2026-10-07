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
Correction: `getEmployerJobPosting()` (`jobPostingService.ts:76-84`) has no route caller. The live ownership scoping in this codebase is on saved searches (`savedSearchRepository.ts`: `listByOwner` `:12-27`, `findByIdAndOwner` `:29-45`, `updateByOwner` `:66-84`, `deleteByOwner` `:86-93`) and on employer writes, where `organizationId` comes from the session (`jobPostingService.ts:45`).

## Multi-tenancy readiness without full multi-tenancy
Where to look: `docs/architecture/auth-and-permissions.md` — the “What would change to add true multi-tenancy” section explains the extension path using the current `SessionUser` and repository boundaries.
Also see: `src/types/domain.ts` for the current session shape and `src/lib/auth/guards.ts` for the current role model.
Risk if wrong: A future tenant migration would require rewriting services instead of layering scoping into existing boundaries.

---

# How each concept actually behaves in this code

The sections above say where to look. The sections below say what you will find there, including where the implementation stops short of the concept. Line numbers are verified against the current files.

## Service layer: strong on rules, weak on atomicity

`createJobPostingService(deps)` (`src/services/jobPostingService.ts:38-148`) is a factory that takes its repositories as parameters. It is the only service built this way. `moderationService`, `savedSearchService`, and `authService` are plain object literals that import their repositories directly (`moderationService.ts:11-13`, `savedSearchService.ts:10-13`, `authService.ts:12-14`), so they cannot be unit-tested without module mocking. That explains why all four existing tests target guards, schemas, or `jobPostingService`, and none target moderation or saved searches.

The service layer owns the rules, but it does not own a transaction. Every multi-write method is a chain of independent awaits (see "Audit atomicity" in `docs/architecture/domain-model.md`).

## Repository pattern: also a scoping layer

The repositories do more than hide Prisma. `savedSearchRepository` deliberately uses `updateMany` and `deleteMany` (`:77`, `:87`) instead of `update` and `delete`, because only the `*Many` forms accept a non-unique `where` such as `{ id, ownerId }`. The cost is that they return `{ count }` rather than the row, which is why `savedSearchService.update()` must re-read the search afterwards (`savedSearchService.ts:95`).

`jobPostingRepository.updateReview()` uses the unique `update` with `where: { id }` (`:90-91`). That is why it cannot also check the current status (Finding R1 in `request-lifecycle.md`).

## Zod validation boundary: double parsing, and one silent field

- Saved-search create is parsed twice: in the route (`src/app/api/admin/saved-searches/route.ts:29`) and again in the service (`savedSearchService.ts:41`). This is harmless and means the service also protects non-HTTP callers.
- Saved-search update is parsed in the route (`[savedSearchId]/route.ts:22`), but the service re-parses only `filters` (`savedSearchService.ts:78-80`). `name` and `scope` are trusted as typed.
- `savedSearchFiltersSchema` adds `reasons` (`savedSearchSchemas.ts:18`), which the query builder ignores (Domain-model "JSON columns").
- `cuidSchema` (`commonSchemas.ts:11`) is only `z.string().min(1)`, and nothing imports it. Route ids are never shape-checked. An arbitrary id simply misses in Prisma and becomes a 404.

## Auth/session flow: correct storage, missing authentication

The storage half is textbook: random 256-bit token, SHA-256 at rest, expiry in the query. The authentication half is missing, because email alone mints a session (Finding A1 in `auth-and-permissions.md`). When you study this concept here, study the session mechanics and treat sign-in as a placeholder.

## RBAC: a matrix with one unused entry and a mirrored UI

The matrix (`permissions.ts:22-29`) is the source of truth on the server. The UI does **not** read it. It re-implements the review rule as `role === "PLATFORM_ADMIN" || role === "MODERATOR"` in two components (`AdminJobPostingsPanel.tsx:17-18`, `ModerationQueuePanel.tsx:9-10`). That is exactly the drift the senior note at `permissions.ts:35` warns about, inside this repo. A change to `adminJobsReview` would not update the buttons. The server stays correct, but the UI would show buttons that return 403, or hide buttons that would work.

`internalJobsRun` (`:28`) is defined and never checked.

## Status and state transitions: guarded on two paths, unguarded on one

`approveJobPosting` and `rejectJobPosting` share `reviewableStatuses` (`jobPostingService.ts:18`). `createFlag` writes status through the same repository method with its own, looser rule (`moderationService.ts:37`). So "every transition goes through one guard" is false: the moderation path is a second, independent state writer. See Findings D1 and D2 in `domain-model.md`.

## Audit logging: best-effort, with one blind spot

Audit rows are written by every interactive mutation except sign-out. The digest path writes none. `AuditLog.metadata` carries `previousStatus` for review decisions (`jobPostingService.ts:109-111`, `:140-142`). It does not carry the rejection reason or the flag note. Audit writes are not atomic with the change they describe.

## Background job design: an HTTP-triggered loop, not a scheduler

`src/jobs/runSavedSearchDigests.ts` is a one-line pass-through (`:11-13`). No cron configuration, queue, or script in `package.json` invokes it. The only trigger is the internal HTTP route. The loop is sequential and unpaginated, and it aborts on the first invalid stored filter (`savedSearchService.ts:171-197`). Despite the "digest" name, nothing is delivered to owners.

## Concept check ladder

1. **Goal:** explain why `savedSearchService.update()` re-reads the row. **Check:** `updateMany` returns `{ count }` (`savedSearchRepository.ts:77`).
2. **Goal:** find the UI copy of a server permission rule. **Check:** search `src/components` for `"MODERATOR"`. Expected: two hits.
3. **Goal:** name the only dependency-injected service. **Check:** search for `create.*Service(`. Expected: only `createJobPostingService`.
4. **Goal:** decide whether the `reasons` filter works. **Check (reading):** `jobPostingFilters.ts:13-50` has no `reasons` branch. Answer: no.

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

---

## Step 0, before everything: read the sign-in route with suspicion

Read `src/services/authService.ts:17-47` before Step 1. It turns an email address into a 14-day session with no secret, and the seeded staff emails are on the home page (`src/components/admin/SessionPanel.tsx:8-13`). Every later step's role checks are correct code fed by an unauthenticated identity. Knowing that first prevents the most common misreading of this repo: concluding that it is secure because its guards are tidy.

## Goal and Check ladder for each step

Do each Check before you move on. **(run)** marks checks that were executed with `node --test` on scratch copies for this doc revision (11 of 11 passed; see `testing-rationale.md`). **(reading)** means the answer comes from the cited lines.

**Step 1, schema.**
- Goal: list which `JobPostingStatus` values the app writes. Check (reading): only `SUBMITTED` (`jobPostingRepository.ts:41`), `APPROVED`, `REJECTED` (`jobPostingService.ts:99`, `:130`), and `FLAGGED` (`moderationService.ts:41`). `DRAFT` and `ARCHIVED` are declared but never written.
- Goal: predict what deleting a user who reviewed a posting does. Check (reading): `onDelete: Restrict` (`schema.prisma:138`) blocks it.

**Step 2, permissions.**
- Goal: find the permission that nothing checks. Check (reading): `internalJobsRun` (`permissions.ts:28`). Search for `"internalJobsRun"` outside this file and you will find no hit.
- Goal: confirm employers have no read path. Check (run): the matrix copy asserts EMPLOYER fails `adminJobsRead`, `adminJobsReview`, `moderationManage`, and `savedSearchManage`. Pass.

**Step 3, guards.**
- Goal: order the failure codes for an employer without an org who calls the employer route. Check (reading): 401 if signed out, 403 "Insufficient permissions" if not EMPLOYER, 403 "must belong to an organization" (`guards.ts:42-51`).
- Goal: show that the internal guard cannot be opened by a missing env var. Check (run): pass for unset, empty, and wrong token.

**Step 4, session.**
- Goal: decide whether role changes apply to live sessions. Check (reading): yes. The role is read from the joined `User` row on every request (`session.ts:32-38`).
- Goal: find who deletes expired sessions. Check (reading): nobody. There is only `deleteByTokenHash` on sign-out (`sessionRepository.ts:32-38`).

**Step 5, validation.**
- Goal: say what `?hasOpenFlags=1` means. Check (run): `false`. Only the literal `"true"` is true (`parse-job-posting-filters.ts:31-34`).
- Goal: find a filter field that validates but does nothing. Check (reading): `reasons` (`savedSearchSchemas.ts:18`) has no branch in `jobPostingFilters.ts:13-50`.

**Step 6, job posting repository.**
- Goal: explain why `updateReview` cannot enforce the current status. Check (reading): `prisma.jobPosting.update` requires a unique `where`, and `{ id }` is used (`:90-91`). A status-conditional write needs `updateMany`.

**Step 7, job posting service.**
- Goal: prove two reviewers can both win. Check (run): the scratch race test yields two fulfilled results, two audits, and a final status of `REJECTED`. Pass, which confirms the bug.
- Goal: find the caller of `getEmployerJobPosting`. Check (reading): none in `src`. Only a test calls it.

**Step 8, moderation service.**
- Goal: decide whether an approved posting can be rejected later. Check (run): yes, via flag, then `FLAGGED`, then reject. Pass, which confirms Finding D1.
- Goal: find which field loses the approver's identity. Check (reading): `reviewedById` (`moderationService.ts:42`).

**Step 9, saved search service.**
- Goal: compare manual and scheduled runs. Check (reading): manual writes an audit row (`:146-155`) and uses `run.createdAt` (`:142`). Scheduled writes no audit and uses `new Date()` (`:188`).
- Goal: show that `MODERATION_QUEUE` cannot be stored as "no open flags". Check (run): `coerceFiltersForScope` overrides `hasOpenFlags: false` to `true`. Pass.

**Step 10, approve route.**
- Goal: predict the status for an approve POST with no body. Check (reading): 500, because `request.json()` throws a `SyntaxError` that `handleRoute` does not map (`handle-route.ts:40-45`).

**Step 11, hooks.**
- Goal: find where a 400's field-level `issues` are lost. Check (reading): `apiFetch` keeps only `payload.error` (`api-client.ts:20-22`).

**Step 12, test.**
- Goal: make the isolation test fail when it should. Check: see the "Test-writing ladder" in `testing-rationale.md`, rung 1.

## Senior-level findings index

Each finding is evidenced in the doc named.

| ID | Finding | Evidence | Doc |
| --- | --- | --- | --- |
| A1 | Email-only sign-in mints admin sessions; user enumeration via 404 | `authService.ts:17-47` | `architecture/auth-and-permissions.md` |
| D1 | Flagging re-opens approved postings | `moderationService.ts:37` | `architecture/domain-model.md` |
| D2 | Flagging overwrites `reviewedById` and `reviewedAt` | `moderationService.ts:39-44`, `jobPostingRepository.ts:95` | same |
| D3 | Resolved flags never release the hold; `countOpenByJobPosting` is unused | `moderationFlagRepository.ts:45-52` | same |
| R1 | Concurrent approve and reject both succeed | `jobPostingRepository.ts:90-91` | `architecture/request-lifecycle.md` |
| R2 | Malformed JSON gives an unlogged 500 | `handle-route.ts:40-45` | same |
| T1 | No transactions; digest writes no audit | no `$transaction` in `src`; `savedSearchService.ts:167-200` | `architecture/domain-model.md` |
| I1 | Employer scoped read has no route; isolation holds only because employers have no read surface | `jobPostingService.ts:76-84` | `architecture/auth-and-permissions.md` |
| S1 | Saved-search `source` is client-controlled; `reasons` filter ignored; `moderationQueue` in run response unfiltered | `savedSearchSchemas.ts:34-36`, `:18`; `savedSearchService.ts:125-128` | `auth-and-permissions.md`, `flow-traces.md` |

## Scope note (honesty cap)

These docs were asked to grow 5-7x. The codebase is about 3,300 lines across about 75 files, and four short unit tests. After every flow was traced to the line, every guard and write path was verified, and the findings above were written up, the grounded material supports about a 2.4x expansion, from 5,965 to about 14,200 words across these ten docs. The docs stop there rather than pad. Not verified here: anything that needs installed dependencies (the Vitest suite, `next build`, a real Postgres run). Those claims are marked "not verified" where they appear.

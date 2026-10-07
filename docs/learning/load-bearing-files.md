# Load-Bearing Files

## `src/lib/auth/guards.ts`
- What it does: Centralizes session, permission, employer-membership, and internal-job guards.
- What calls it: `src/app/api/admin/job-postings/route.ts`, `src/app/api/admin/saved-searches/route.ts`, `src/app/api/employer/job-postings/route.ts`, and `src/app/api/internal/saved-search-digests/run/route.ts`.
- What it calls: `src/lib/auth/session.ts`, `src/lib/constants/permissions.ts`, and `src/lib/http/api-error.ts`.
- What would break or become insecure if this file were wrong: Protected routes could allow unauthorized reviews, moderation actions, or background job execution.
- What a junior engineer would likely miswrite here: Role checks without ownership checks, especially around employer routes.

## `src/services/jobPostingService.ts`
- What it does: Owns job posting submission, approval, rejection, and scoped employer reads.
- What calls it: `src/app/api/employer/job-postings/route.ts`, `src/app/api/admin/job-postings/route.ts`, `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts`, and `src/app/api/admin/job-postings/[jobPostingId]/reject/route.ts`.
- What it calls: `src/repositories/jobPostingRepository.ts` and `src/repositories/auditLogRepository.ts`.
- What would break or become insecure if this file were wrong: Invalid status transitions could slip through and audit history would drift from actual workflow changes.
- What a junior engineer would likely miswrite here: Calling `updateReview()` without first checking the current status.

## `src/repositories/jobPostingRepository.ts`
- What it does: Issues the queue queries and all primary job posting writes.
- What calls it: `src/services/jobPostingService.ts` and `src/services/savedSearchService.ts`.
- What it calls: `src/lib/db/prisma.ts` and `src/lib/queries/jobPostingFilters.ts`.
- What would break or become insecure if this file were wrong: Employer ownership scoping could fail and admin queue results could leak or omit important data.
- What a junior engineer would likely miswrite here: Replacing `findByIdForOrganization()` with `findById()` for convenience.

## `src/services/moderationService.ts`
- What it does: Owns moderation flag creation and resolution plus the parent posting hold behavior.
- What calls it: `src/app/api/admin/job-postings/[jobPostingId]/moderation-flags/route.ts` and `src/app/api/admin/job-postings/[jobPostingId]/moderation-flags/[flagId]/resolve/route.ts`.
- What it calls: `src/repositories/moderationFlagRepository.ts`, `src/repositories/jobPostingRepository.ts`, and `src/repositories/auditLogRepository.ts`.
- What would break or become insecure if this file were wrong: Flags could resolve against the wrong parent entity or silently restore postings without review.
- What a junior engineer would likely miswrite here: Treating flag resolution as equivalent to final approval.

## `src/services/savedSearchService.ts`
- What it does: Owns saved search CRUD, owner scoping, manual runs, and scheduled digest execution.
- What calls it: `src/app/api/admin/saved-searches/route.ts`, `src/app/api/admin/saved-searches/[savedSearchId]/route.ts`, `src/app/api/admin/saved-searches/[savedSearchId]/run/route.ts`, and `src/jobs/runSavedSearchDigests.ts`.
- What it calls: `src/repositories/savedSearchRepository.ts`, `src/repositories/jobPostingRepository.ts`, `src/repositories/moderationFlagRepository.ts`, and `src/repositories/auditLogRepository.ts`.
- What would break or become insecure if this file were wrong: Saved searches could escape owner scoping, run invalid stored filters, or produce untrustworthy snapshots.
- What a junior engineer would likely miswrite here: Trusting `savedSearch.filters` from the database without re-validating it.

## `src/app/api/auth/session/route.ts`
- What it does: Owns session HTTP creation, lookup, and deletion.
- What calls it: `src/hooks/useSession.ts`.
- What it calls: `src/services/authService.ts`, `src/lib/auth/session.ts`, and `src/lib/validation/authSchemas.ts`.
- What would break or become insecure if this file were wrong: Cookies could be set incorrectly, raw tokens could leak, or invalid sign-in payloads could reach auth services.
- What a junior engineer would likely miswrite here: Writing the raw token to the database instead of only to the cookie.

## `src/lib/validation/jobPostingSchemas.ts`
- What it does: Defines the core request schemas for posting creation, filtering, review, and moderation.
- What calls it: Employer/admin routes and `src/lib/http/parse-job-posting-filters.ts`.
- What it calls: `zod` and shared primitives from `src/lib/validation/commonSchemas.ts`.
- What would break or become insecure if this file were wrong: Invalid payloads would enter services, and queue filters would behave unpredictably.
- What a junior engineer would likely miswrite here: Moving the salary constraint into UI-only validation and leaving APIs unprotected.

## `src/lib/http/handle-route.ts`
- What it does: Converts domain errors and `ZodError`s into consistent JSON responses.
- What calls it: Every route handler under `src/app/api`.
- What it calls: `src/lib/http/api-error.ts` and `zod`.
- What would break or become insecure if this file were wrong: Routes would return inconsistent status codes or leak stack-like error details.
- What a junior engineer would likely miswrite here: Copy-pasting custom error handling into each route instead of keeping one edge translator.

## `prisma/schema.prisma`
- What it does: Defines persistence structure, relations, enums, and indexable workflow fields.
- What calls it: Prisma client generation, then every repository through `src/lib/db/prisma.ts`.
- What it calls: Environment configuration via `DATABASE_URL`.
- What would break or become insecure if this file were wrong: The rest of the architecture would sit on a weak data model with missing constraints or missing workflow metadata.
- What a junior engineer would likely miswrite here: Omitting actor references like `reviewedById` and later discovering audit questions cannot be answered.

---

## Verified anchors and corrections for the files above

These notes were re-checked against the code. Where an entry above is incomplete or wrong, the correction is stated here.

### `src/lib/auth/guards.ts`
- Callers, complete: all 13 route files except `src/app/api/auth/session/route.ts`. The list above names only four.
- Line anchors: `assertPermissionForUser` `:16-22`, `requireSessionUser` `:24-32`, `requirePermission` `:34-40`, `requireEmployerMembership` `:42-51`, `requireInternalJobToken` `:53-62`.
- Unstated weakness: the guards trust whatever `getRequestSessionUser()` returns, and that user can be minted with only an email (`authService.ts:17-47`). The guards are correct. The identity feeding them is not authenticated.

### `src/services/jobPostingService.ts`
- "Scoped employer reads": `getEmployerJobPosting()` (`:76-84`) has no route caller. Only a test reaches it.
- A second caller of `jobPostingRepository` bypasses this service. `src/app/api/admin/job-postings/[jobPostingId]/route.ts:23` calls `findById()` directly, and `moderationService.ts:24` and `:39` read and write postings without this service's transition guard.
- Line anchors: `reviewableStatuses` `:18`, submit `:40-66`, approve `:86-115`, reject `:117-146`.

### `src/repositories/jobPostingRepository.ts`
- Callers, complete: `jobPostingService.ts`, `moderationService.ts`, `savedSearchService.ts`, and the admin detail route. The list above omits the last two.
- `adminInclude` (`:13-25`) includes full `submittedBy` and `reviewedBy` `User` rows. `User` has no secret columns (`schema.prisma:88-105`), so nothing sensitive leaks today. A future `passwordHash` column would leak through every admin list response unless these includes switch to `select`.
- `findById()` overrides `adminInclude.moderationFlags` to include resolved flags (`:51-58`). List views show only open flags.

### `src/services/moderationService.ts`
- Line anchors: `createFlag` `:16-59`, status rule `:37`, hold write `:39-44`, `resolveFlag` `:61-90`.
- Unstated: this file is a second writer of `JobPosting.status` with its own rule. It overwrites `reviewedById` and `reviewedAt` (Finding D2 in `domain-model.md`).

### `src/services/savedSearchService.ts`
- Line anchors: `coerceFiltersForScope` `:21-33`, `update` `:63-96`, `runByOwner` `:115-165`, `runScheduledDigests` `:167-200`.
- Unstated: the digest path writes no audit row, attributes runs to the owner (`:178`), and aborts the whole batch on one bad stored filter (`:172`).

### `src/app/api/auth/session/route.ts`
- The "what would break" list omits the most important fact: this route authenticates by email only. See Finding A1.

### `src/lib/http/handle-route.ts`
- Unstated: non-Zod, non-ApiError errors, including malformed request JSON, become an unlogged 500 (`:40-45`).

## Files the original list missed

### `src/lib/queries/jobPostingFilters.ts`
- What it does: translates validated filters into a Prisma `where` (`buildJobPostingWhereClause`, `:13-50`).
- What calls it: `jobPostingRepository.listForAdmin()` (`:75`), which serves the admin list, manual saved-search runs, and the digest.
- What would break: every list and saved search. A bug here returns too much or too little across three features at once.
- What a junior would miswrite: forgetting `mode: "insensitive"` (`:18-20`), or reading `reasons` from the filter type without adding a branch. That second gap is already present.

### `src/repositories/savedSearchRepository.ts`
- What it does: owner-scoped CRUD plus run history.
- Load-bearing because `ownerId` appears in every `where` except `listAllWithOwners()` (`:47-53`). That method is intentionally global for the digest. Calling it from a user-facing route would leak every user's searches.

### `src/lib/auth/session-cookie.ts`
- Two functions (`:11-17`). If `hashSessionToken` changed algorithm or encoding, every existing session would stop resolving at once. That forces a global sign-out, which is safe but disruptive.

### `src/components/admin/SessionPanel.tsx`
- Load-bearing for security posture rather than logic. It advertises the seeded staff emails (`:8-13`), which, combined with email-only sign-in, are the keys to the admin console.

## Check

**Goal:** confirm the complete caller list for `jobPostingRepository`. **Check (reading):** search `src` for `jobPostingRepository.`. Expected files: the three services and `src/app/api/admin/job-postings/[jobPostingId]/route.ts`. The search also matches `src/lib/queries/jobPostingFilters.ts:3`, but that hit is a doc comment, not a call.

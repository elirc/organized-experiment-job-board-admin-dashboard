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

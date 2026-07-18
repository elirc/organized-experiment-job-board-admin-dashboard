# Flow Traces

## Flow: Employer submits a job posting
1. `src/components/admin/EmployerSubmissionPanel.tsx` — submit button calls the mutation created by `useMutation()`.
2. `src/lib/http/api-client.ts` — `apiFetch()` sends `POST /api/employer/job-postings`.
3. `src/app/api/employer/job-postings/route.ts` — `POST()` begins the employer submission path.
4. `src/lib/auth/guards.ts` — `requireEmployerMembership()` checks authentication, the `EMPLOYER` role, and `organizationId`.
5. `src/lib/validation/jobPostingSchemas.ts` — `employerJobPostingCreateSchema.parse()` validates the body.
6. `src/services/jobPostingService.ts` — `submitEmployerJobPosting()` forces the new record into the `SUBMITTED` state.
7. `src/repositories/jobPostingRepository.ts` — `createSubmittedJobPosting()` writes the row with `submittedAt`.
8. `src/repositories/auditLogRepository.ts` — `create()` records `JOB_POSTING_SUBMITTED`.
9. Returns `{ jobPosting }`

## Flow: Moderator approves a flagged posting
1. `src/components/admin/AdminJobPostingsPanel.tsx` — Approve button calls `approveJobPosting(job.id)`.
2. `src/hooks/useAdminJobPostings.ts` — `approveMutation` fires `POST /api/admin/job-postings/[jobPostingId]/approve`.
3. `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts` — `POST()` checks role and parses the body.
4. `src/lib/auth/guards.ts` — `requirePermission()` enforces `adminJobsReview`.
5. `src/lib/validation/jobPostingSchemas.ts` — `approveJobPostingSchema.parse()` validates the request payload.
6. `src/services/jobPostingService.ts` — `approveJobPosting()` rejects non-reviewable statuses and applies the transition.
7. `src/repositories/jobPostingRepository.ts` — `findById()` loads the current state and `updateReview()` persists `APPROVED`.
8. `src/repositories/auditLogRepository.ts` — `create()` records the reviewer and previous status.
9. Returns `{ jobPosting }`

## Flow: Moderator flags a posting for policy review
1. `src/components/admin/AdminJobPostingsPanel.tsx` — Flag button collects prompt input and calls `flagJobPosting(...)`.
2. `src/hooks/useAdminJobPostings.ts` — `flagMutation` fires `POST /api/admin/job-postings/[jobPostingId]/moderation-flags`.
3. `src/app/api/admin/job-postings/[jobPostingId]/moderation-flags/route.ts` — `POST()` verifies permission and parses the body.
4. `src/lib/auth/guards.ts` — `requirePermission()` enforces `moderationManage`.
5. `src/lib/validation/jobPostingSchemas.ts` — `moderationFlagCreateSchema.parse()` validates the flag reason and note.
6. `src/services/moderationService.ts` — `createFlag()` creates the child flag and moves the parent posting into `FLAGGED`.
7. `src/repositories/moderationFlagRepository.ts` — `create()` writes the child flag.
8. `src/repositories/jobPostingRepository.ts` — `updateReview()` persists the parent posting hold state.
9. `src/repositories/auditLogRepository.ts` — `create()` records `MODERATION_FLAG_CREATED`.
10. Returns `{ moderationFlag }`

## Flow: Support analyst is rejected from approving a posting
1. `src/components/admin/AdminJobPostingsPanel.tsx` — if a support analyst tried to call the approve endpoint manually, the UI is not the final boundary.
2. `src/hooks/useAdminJobPostings.ts` — `approveMutation` still targets `POST /api/admin/job-postings/[jobPostingId]/approve`.
3. `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts` — `POST()` calls `requirePermission(request, "adminJobsReview")`.
4. `src/lib/auth/guards.ts` — `requirePermission()` resolves the user, then `assertPermissionForUser()` throws `ApiError(403, ...)`.
5. `src/lib/constants/permissions.ts` — `roleHasPermission()` returns `false` for `SUPPORT_ANALYST` and `adminJobsReview`.
6. `src/lib/http/handle-route.ts` — converts the `ApiError` into `{ error: "Insufficient permissions" }`.
7. Returns `403`

## Flow: Support analyst creates and runs a saved search
1. `src/components/admin/SavedSearchesPanel.tsx` — Save Search button calls `createSavedSearch(...)`, and Run Now later calls `runSavedSearch(search.id)`.
2. `src/hooks/useSavedSearches.ts` — `createMutation` fires `POST /api/admin/saved-searches`, then `runMutation` fires `POST /api/admin/saved-searches/[savedSearchId]/run`.
3. `src/app/api/admin/saved-searches/route.ts` — `POST()` checks `savedSearchManage` and validates the payload with `createSavedSearchSchema`.
4. `src/services/savedSearchService.ts` — `create()` persists the saved search under the current user id.
5. `src/repositories/savedSearchRepository.ts` — `create()` writes the search row.
6. `src/app/api/admin/saved-searches/[savedSearchId]/run/route.ts` — `POST()` validates the run request.
7. `src/services/savedSearchService.ts` — `runByOwner()` reloads the owner-scoped search, re-validates `savedSearch.filters`, runs the query, and stores a snapshot.
8. `src/repositories/jobPostingRepository.ts` — `listForAdmin()` executes the search.
9. `src/repositories/savedSearchRepository.ts` — `createRun()` and `updateByOwner()` persist execution history.
10. Returns `{ savedSearchId, runId, matchCount, ... }`

## Flow: Internal background digest runs every saved search
1. `src/app/api/internal/saved-search-digests/run/route.ts` — internal caller hits the route with `x-internal-job-token`.
2. `src/lib/auth/guards.ts` — `requireInternalJobToken()` rejects invalid job callers before work starts.
3. `src/jobs/runSavedSearchDigests.ts` — `runSavedSearchDigests()` delegates to the service layer.
4. `src/services/savedSearchService.ts` — `runScheduledDigests()` loops saved searches, re-validates stored filter JSON, runs matching queries, and records snapshots.
5. `src/repositories/savedSearchRepository.ts` — `listAllWithOwners()`, `createRun()`, and `updateByOwner()` perform the persisted batch work.
6. `src/repositories/jobPostingRepository.ts` — `listForAdmin()` executes each search query.
7. Returns `{ results }`

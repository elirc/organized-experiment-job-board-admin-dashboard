# Request Lifecycle

Request: Employer submits a new job posting for approval
1. `src/app/api/employer/job-postings/route.ts` — `POST()` receives JSON and calls `requireEmployerMembership()`.
2. `src/lib/auth/guards.ts` — `requireEmployerMembership()` verifies the session, checks the `EMPLOYER` role, and ensures `organizationId` exists.
3. `src/lib/validation/jobPostingSchemas.ts` — `employerJobPostingCreateSchema.parse()` validates the payload and salary refinement.
4. `src/services/jobPostingService.ts` — `submitEmployerJobPosting()` applies the business rule that employer submissions enter the system as `SUBMITTED`.
5. `src/repositories/jobPostingRepository.ts` — `createSubmittedJobPosting()` writes the record with `submittedAt`.
6. `src/repositories/auditLogRepository.ts` — `create()` records the `JOB_POSTING_SUBMITTED` audit event.
7. Returns `201` with `{ jobPosting }`

Request: Moderator approves a flagged job posting
1. `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts` — `POST()` receives the route param and calls `requirePermission(request, "adminJobsReview")`.
2. `src/lib/auth/guards.ts` — `requirePermission()` resolves the session user and checks the permission matrix through `assertPermissionForUser()`.
3. `src/lib/validation/jobPostingSchemas.ts` — `approveJobPostingSchema.parse()` validates the body shape even though the payload is intentionally small.
4. `src/services/jobPostingService.ts` — `approveJobPosting()` loads the posting and rejects any status outside `SUBMITTED` or `FLAGGED`.
5. `src/repositories/jobPostingRepository.ts` — `findById()` loads the posting and `updateReview()` writes the approved state plus reviewer metadata.
6. `src/repositories/auditLogRepository.ts` — `create()` records the `JOB_POSTING_APPROVED` event with the previous status.
7. Returns `200` with `{ jobPosting }`

Request: Support analyst lists saved searches and runs one manually
1. `src/app/api/admin/saved-searches/route.ts` — `GET()` calls `requirePermission(request, "savedSearchManage")`.
2. `src/lib/auth/guards.ts` — `requirePermission()` allows `SUPPORT_ANALYST` because the permission matrix permits read/write saved search access.
3. `src/services/savedSearchService.ts` — `listByOwner()` scopes the read to the current user id.
4. `src/repositories/savedSearchRepository.ts` — `listByOwner()` loads the current user's saved searches and recent runs.
5. Returns `200` with `{ savedSearches }`

Request: Internal saved search digest run
1. `src/app/api/internal/saved-search-digests/run/route.ts` — `POST()` reads the internal token header.
2. `src/lib/auth/guards.ts` — `requireInternalJobToken()` rejects bad internal callers before job execution starts.
3. `src/jobs/runSavedSearchDigests.ts` — `runSavedSearchDigests()` provides the narrow batch entry point.
4. `src/services/savedSearchService.ts` — `runScheduledDigests()` reloads each saved search, re-validates stored filters, runs the query, and records the run snapshot.
5. `src/repositories/savedSearchRepository.ts` — `listAllWithOwners()`, `createRun()`, and `updateByOwner()` persist the execution results.
6. Returns `200` with `{ results }`

Request: Support analyst tries to approve a job posting and is rejected
1. `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts` — `POST()` begins the request.
2. `src/lib/auth/guards.ts` — `requirePermission(request, "adminJobsReview")` resolves the session but fails the role check.
3. `src/lib/constants/permissions.ts` — the `adminJobsReview` matrix omits `SUPPORT_ANALYST`, so `assertPermissionForUser()` throws `ApiError(403, "Insufficient permissions")`.
4. `src/lib/http/handle-route.ts` — `handleRoute()` converts the `ApiError` into a JSON response.
5. Returns `403` with `{ error: "Insufficient permissions" }`

Request: Employer submits invalid salary bounds and is rejected
1. `src/app/api/employer/job-postings/route.ts` — `POST()` authenticates the employer and reads JSON.
2. `src/lib/validation/jobPostingSchemas.ts` — `employerJobPostingCreateSchema.parse()` fails the `salaryMin <= salaryMax` refinement.
3. `src/lib/http/handle-route.ts` — `handleRoute()` catches the `ZodError` and formats the response.
4. Returns `400` with `{ error: "Validation failed", issues }`

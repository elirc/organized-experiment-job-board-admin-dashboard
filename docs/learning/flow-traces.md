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

---

## Line-pinned additions

The flows above name functions. The flows below pin every hop to a line, and they cover the paths the original list skipped: sign-in, reject, resolve, and the digest loop in detail. All line numbers were re-read from the files for this revision.

## Flow: Sign in as a seeded user (no password)

1. `src/components/admin/SessionPanel.tsx:8-13`: the four demo emails are hard-coded. `:16` preselects `admin@jobboard.local`.
2. `:86`: the button calls `signIn(email)`, which is `signInMutation.mutateAsync` (`src/hooks/useSession.ts:18-27`). It sends `POST /api/auth/session` with `{ email }`.
3. `src/app/api/auth/session/route.ts:25`: `signInSchema.parse` checks only that the value is an email.
4. `src/services/authService.ts:18-22`: user lookup, 404 if missing.
5. `:24-31`: random token, 14-day expiry, hashed row insert.
6. `:33-41`: `SESSION_CREATED` audit with `entityId: user.id`.
7. `route.ts:30-38`: `Set-Cookie` with `httpOnly` and `sameSite=lax`.
8. `useSession.ts:24-26`: invalidates `["session"]`, which refetches `GET /api/auth/session` (`route.ts:16-21`). That returns `{ user }` built in `session.ts:32-38`.

There is no step where a secret is verified. See Finding A1 in `docs/architecture/auth-and-permissions.md`.

## Flow: Moderator rejects a posting

1. `src/components/admin/AdminJobPostingsPanel.tsx:101-106`: `window.prompt("Rejection reason")`. An empty or cancelled prompt sends nothing (`:103`).
2. `src/hooks/useAdminJobPostings.ts:65-72`: `POST /api/admin/job-postings/{id}/reject` with `{ rejectionReason }`.
3. `src/app/api/admin/job-postings/[jobPostingId]/reject/route.ts:21`: `requirePermission(request, "adminJobsReview")`.
4. `:22`: `rejectJobPostingSchema` requires a trimmed, non-empty reason of at most 500 characters (`src/lib/validation/jobPostingSchemas.ts:63-65`). A prompt answer of `"   "` passes the client check at `:103`, then fails here with 400.
5. `src/services/jobPostingService.ts:118-126`: load, 404, then 409 unless the status is `SUBMITTED` or `FLAGGED`.
6. `:128-133`: `updateReview({ status: "REJECTED", rejectionReason })` sets `reviewedAt` (`jobPostingRepository.ts:95`).
7. `:135-143`: `JOB_POSTING_REJECTED` audit with `previousStatus`. The reason text is not in the audit metadata. It lives only on the posting row, where a later approve overwrites it with `null` (`jobPostingService.ts:101`, `jobPostingRepository.ts:96`). This can happen if the posting is flagged first, because flagging re-opens review.
8. `useAdminJobPostings.ts:71`: `refreshAdminData` invalidates the jobs, moderation, and saved-search queries (`:48-54`).

## Flow: Moderator resolves a flag

1. `src/components/admin/ModerationQueuePanel.tsx:39-47`: prompt for a resolution note, then `resolveFlag({ jobPostingId, flagId, resolutionNote })`.
2. `src/hooks/useAdminJobPostings.ts:83-93`: `POST /api/admin/job-postings/{jobPostingId}/moderation-flags/{flagId}/resolve`.
3. `src/app/api/admin/job-postings/[jobPostingId]/moderation-flags/[flagId]/resolve/route.ts:21`: `moderationManage`.
4. `:22`: `moderationFlagResolveSchema` (`jobPostingSchemas.ts:72-74`).
5. `src/services/moderationService.ts:67`: `findOpenByIdAndJob(flagId, jobPostingId)` (`moderationFlagRepository.ts:23-31`) requires id, parent, and `OPEN` to match together. A flag id under the wrong posting, or an already-resolved flag, returns 404 (`:69-71`).
6. `:73-77`: `resolve()` updates `where: { id }` (`moderationFlagRepository.ts:35`). The parent check happened in step 5, so this is safe unless two resolves race. Then both pass step 5, and the second overwrites `resolvedById` and `resolutionNote`.
7. `:79-87`: `MODERATION_FLAG_RESOLVED` audit.
8. The posting is **not** touched and stays `FLAGGED` (Finding D3 in `domain-model.md`).

## Flow: Digest loop in detail

1. `src/app/api/internal/saved-search-digests/run/route.ts:18`: token guard.
2. `:19`: `runSavedSearchDigests()` (`src/jobs/runSavedSearchDigests.ts:11-13`) is a one-line pass-through.
3. `src/services/savedSearchService.ts:168`: `listAllWithOwners()` loads every saved search with no pagination (`savedSearchRepository.ts:47-53`).
4. `:171`: a sequential `for...of` loop. For each search:
   - `:172` re-parses the filters (a `ZodError` here aborts the whole batch);
   - `:173` forces `hasOpenFlags: true` for `MODERATION_QUEUE`;
   - `:174` runs a full `listForAdmin()` with all includes;
   - `:176-185` creates a run row with `triggeredById: savedSearch.ownerId`, so the scheduler's actions are attributed to the owner;
   - `:187-190` sets `lastRunAt: new Date()`, not `run.createdAt` as the manual path does (`:142`);
   - `:192-196` pushes `{ savedSearchId, ownerEmail, matchCount }`.
5. No `SAVED_SEARCH_RUN` audit is written on this path, unlike the manual path (`:146-155`).
6. No digest is sent. Despite the name, nothing emails or notifies anyone. The results only come back in the HTTP response.

## Flow: Manual run of a MODERATION_QUEUE search

The original flow trace stops at "Returns". Two details matter for what the response contains:

- `matches` comes from `listForAdmin(normalizedFilters)` (`savedSearchService.ts:124`), so the stored filters apply.
- `moderationQueue` comes from `moderationFlagRepository.listQueue()` (`:125-128`) with **no filter**. It contains every open flag in the system, whatever the saved search's `query` or `statuses` say. A saved search named "Acme flags only" still returns every organization's open flags in that field.

## Trace exercises

1. **Goal:** find where an employer's organization id comes from. **Check:** follow `src/app/api/employer/job-postings/route.ts:18-24` to `jobPostingService.ts:45`. Answer: the session, never the body.
2. **Goal:** find which flow writes `reviewedById` without a review decision. **Check:** search for `updateReview(` callers. Answer: `moderationService.ts:39`.
3. **Goal:** explain why a resolved flag still leaves the posting in the posting queue. **Check:** the resolve flow, step 8.
4. **Goal:** say what happens to digest results for a search whose owner was deleted. **Check:** `schema.prisma:175` cascades the delete, so the search no longer exists and is not in step 3's list.

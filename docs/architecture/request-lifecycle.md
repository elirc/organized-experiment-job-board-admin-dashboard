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
6. The original title promised a manual run, which is a second request: `POST /api/admin/saved-searches/[savedSearchId]/run`. In `src/app/api/admin/saved-searches/[savedSearchId]/run/route.ts`, `:21` checks `savedSearchManage`, `:22` parses `{ source }` (default `"MANUAL"`), and `:24-28` calls `savedSearchService.runByOwner()`. That method reloads the search by `id` and `ownerId` (`src/services/savedSearchService.ts:116`), re-validates its JSON (`:122`), runs `listForAdmin()` (`:124`), and writes a run row, `lastRunAt`, and an audit row (`:130-155`). Returns `200` with `{ savedSearchId, runId, scope, matchCount, matches, moderationQueue }` (`:157-164`).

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

## The approve request with line numbers

This is the same "Moderator approves" trace, pinned to lines, so you can step through it with a debugger.

1. `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts:16-19`: `POST(request, context)`. The param type is declared as a plain object, `{ params: { jobPostingId: string } }` (`:18`).
2. `:20` enters `handleRoute()` (`src/lib/http/handle-route.ts:16-47`).
3. `:21` calls `requirePermission(request, "adminJobsReview")`. That runs `requireSessionUser()` (`guards.ts:24-32`), which runs `getRequestSessionUser()` (`session.ts:17-39`): cookie, then SHA-256, then `findActiveByTokenHash()` (`sessionRepository.ts:18-30`). Then `assertPermissionForUser()` (`guards.ts:16-22`).
4. `:22` runs `approveJobPostingSchema.parse(await request.json())`. The schema is `{ reviewNote?: string }` (`jobPostingSchemas.ts:59-61`). The parsed value is discarded, so `reviewNote` is validated and then never stored anywhere.
5. `:24-27` calls `jobPostingService.approveJobPosting(id, sessionUser)`.
6. `jobPostingService.ts:87` loads the posting with `findById()` (`jobPostingRepository.ts:48-60`), including all flags, organization, submitter, and reviewer.
7. `:89-91` returns 404 if the posting is missing. `:93-95` returns 409 if the status is not `SUBMITTED` or `FLAGGED`.
8. `:97-102` calls `updateReview()` (`jobPostingRepository.ts:84-100`), which runs `prisma.jobPosting.update({ where: { id } ... })`.
9. `:104-112` writes the audit row with `previousStatus`.
10. `route.ts:29` returns `jsonOk({ jobPosting })` with status 200.

### Finding R1: concurrent reviews both succeed

Steps 6-8 are check-then-act. The update at step 8 filters on `id` only (`jobPostingRepository.ts:91`), not on `{ id, status: posting.status }`. Two requests that both read `SUBMITTED` both pass step 7, both write, and both audit with `previousStatus: "SUBMITTED"`.

A scratch copy of `approveJobPosting()` and `rejectJobPosting()` (`jobPostingService.ts:86-146`) was run with `node --test` against an in-memory fake repository that yields between read and write. `Promise.allSettled([approve, reject])` gave two fulfilled results, two audit events, and a final status of `REJECTED`: last writer wins. A sequential retry was correctly refused with 409.

A fix is a conditional update, `updateMany({ where: { id, status: { in: ["SUBMITTED", "FLAGGED"] } } })`, which returns 409 when `count === 0`. Run it in the same transaction as the audit write.

### Finding R2: malformed or empty JSON bodies return 500

Every mutating route calls `await request.json()` inside `handleRoute()`. Invalid JSON, including an empty body on the approve route, throws a `SyntaxError`. `handleRoute()` handles only `ZodError` (`handle-route.ts:20-28`) and `ApiError` (`:30-38`), so the request falls through to `{ error: "Internal server error" }` with status 500 (`:40-45`). The UI never triggers this, because `useAdminJobPostings.ts:60` always sends `"{}"`. `curl -X POST .../approve` with no body does. The original doc's claim that validation "runs on seemingly empty approval payloads" is true only for `{}`, not for a missing body.

The same branch swallows the error itself. Nothing is logged in `handleRoute()`, so a 500 from Prisma (for example, a foreign-key violation) leaves no server-side trace.

### Note R3: the `params` type versus `package.json`

`package.json` pins `"next": "^15.0.0"`. In Next.js 15, the second argument's `params` is a Promise, but every dynamic route here declares and reads it synchronously (`context.params.jobPostingId`). Next 15 keeps a synchronous compatibility path with a warning, so the handlers likely work in development. The declared type may fail the `next build` type check. This was **not verified**: dependencies are not installed in this workspace and no build was run. If `next build` reports an invalid second-argument type on these routes, change the type to `{ params: Promise<{ ... }> }` and use `await context.params`.

## Error-shape reference (from `handle-route.ts`)

| Thrown | Status | Body |
| --- | --- | --- |
| `ZodError` | 400 | `{ error: "Validation failed", issues: error.flatten() }` |
| `ApiError(s, msg, details)` | `s` | `{ error: msg, details }`. `details` is undefined everywhere in `src`, so it is omitted from the JSON |
| anything else | 500 | `{ error: "Internal server error" }` |

The client wrapper `apiFetch()` (`src/lib/http/api-client.ts:9-25`) turns any non-2xx response into `new Error(payload.error ?? "Request failed")`. Zod `issues` never reach the UI. A 400 shows only "Validation failed".

## Debugging scenarios

**"Flag" does nothing in the UI.** The Flag button passes the `window.prompt` text straight through (`AdminJobPostingsPanel.tsx:113-122`). `moderationReasonSchema` is a case-sensitive enum (`jobPostingSchemas.ts:24`), so typing `spam` gives a 400. The call is `void flagJobPosting(...)` with no error UI, so the rejection is unhandled and invisible. Diagnose it in the browser network tab: you will see a 400 with `issues.fieldErrors.reason`.

**The posting queue is empty after you edit the status box.** The status input is free text (`AdminJobPostingsPanel.tsx:34-39`). A typo such as `SUBMITED` makes `statuses` fail `z.array(jobPostingStatusSchema)` (`jobPostingSchemas.ts:52`), so the whole list request returns 400 and the table renders nothing.

**`?hasOpenFlags=1` shows postings with no flags.** `parse-job-posting-filters.ts:31-34` treats only the literal string `"true"` as true. Any other present value, including `1`, `TRUE`, and the empty string, becomes `false`, which `jobPostingFilters.ts:43-47` turns into `none: { status: "OPEN" }`. Confirmed with a scratch copy under `node --test`.

**The internal digest returns 401 even with the right token.** `INTERNAL_JOB_TOKEN` must be present in the server process's environment. An empty value is treated as unset (`guards.ts:57`). Header names are case-insensitive, but the value must match byte for byte, with no trailing whitespace.

**The digest returns 400 halfway through.** `runScheduledDigests()` parses each stored filter inside the loop (`savedSearchService.ts:172`). One invalid row, for example a status removed from the enum after it was saved, throws a `ZodError`. That aborts the batch with 400. Searches before it already have run rows committed, and searches after it are skipped. Check `SavedSearchRun.createdAt` to find where it stopped.

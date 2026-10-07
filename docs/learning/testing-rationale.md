# Testing Rationale

`tests/auth-authorization.test.ts` — `rejects a support analyst from a review-only action with 403`

This is worth testing because role drift is one of the easiest ways to create a privilege escalation bug in an internal tool. The test targets `assertPermissionForUser()` in `src/lib/auth/guards.ts`, which is the reusable authorization seam behind protected routes. A more complete production suite would add request-level coverage for `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts`, plus session-backed tests proving the same `403` is returned over HTTP and not just from the guard helper.

`tests/job-posting-validation.test.ts` — `rejects salary ranges where the minimum exceeds the maximum`

This matters because malformed employer submissions should fail before they can enter the review queue or corrupt reporting assumptions. The test targets `employerJobPostingCreateSchema` in `src/lib/validation/jobPostingSchemas.ts`, which is the real validation boundary for every caller. A more complete production suite would add more bad-input cases: missing description length, unknown employment types, and malformed JSON payloads at the route level.

`tests/job-posting-state-transition.test.ts` — `rejects approving a posting that is already approved`

This guards against duplicate processing and retry bugs, especially when users double-click buttons or clients retry failed requests. The test hits `approveJobPosting()` in `src/services/jobPostingService.ts`, which is where the state machine actually lives. A more complete production suite would test every allowed and disallowed transition pair, plus concurrent review attempts against the same posting.

`tests/job-posting-data-isolation.test.ts` — `does not return a posting when an employer asks for another organization's job`

This matters because ownership leaks are quiet and severe: the system can appear functional while returning someone else's data. The test targets `getEmployerJobPosting()` in `src/services/jobPostingService.ts`, which depends on the scoped repository method `findByIdForOrganization()` in `src/repositories/jobPostingRepository.ts`. A more complete production suite would include repository-level integration tests against a real database and route-level tests proving an authenticated employer still gets `404` or `403` when reaching across organization boundaries.

## What each test actually proves

The paragraphs above describe intent. This section describes what the assertions pin down. The difference matters.

### `tests/auth-authorization.test.ts`
- **Asserts:** `assertPermissionForUser(SUPPORT_ANALYST, "adminJobsReview")` throws an `ApiError` with status 403 (`:17-24`).
- **Does not cover:** `requireSessionUser`'s 401 path, `requireEmployerMembership`'s no-organization 403, or `requireInternalJobToken`. It also does not check whether any route actually calls the guard. Deleting line `:21` from the approve route would not fail any test.
- **Style note:** the `try/catch` at `:19-24` re-runs the call. If the function ever stopped throwing, the `catch` body would never execute, so that block alone would pass vacuously. The `toThrowError(ApiError)` at `:17` is what carries the assertion.

### `tests/job-posting-validation.test.ts`
- **Asserts:** `salaryMin > salaryMax` fails `safeParse` (`:8-18`).
- **Does not cover:** that the failure is the salary rule. The test checks only `result.success === false`. If the description fixture fell below 50 characters (`jobPostingSchemas.ts:30`), the test would still pass for the wrong reason. The current fixture is long enough. Asserting `result.error.issues[0].path` equals `["salaryMax"]` would make it precise.

### `tests/job-posting-state-transition.test.ts`
- **Asserts:** approving an `APPROVED` posting rejects with status 409 (`:25-35`).
- **Does not cover:** reject guards, the `FLAGGED` to approve path, that `updateReview` and `auditLogRepository.create` were **not** called on the 409 path (both are `vi.fn()` and never inspected), or concurrency.

### `tests/job-posting-data-isolation.test.ts`
- **Asserts:** if the repository returns `null`, the service throws 404 (`:22-24`).
- **Does not cover:** isolation itself. The mock at `:13` returns `null` for **any** arguments, so the test stays green even if `getEmployerJobPosting()` stopped passing `organizationId`. Also, no route calls `getEmployerJobPosting()`, so the test guards code that production never runs.
- **Strengthening:** assert `expect(findByIdForOrganization).toHaveBeenCalledWith("job_other_org", "org_acme")`.

## Untested surfaces, ranked by risk

1. `authService.signIn`: email-only session minting (Finding A1).
2. `moderationService`: the second status writer, and the reviewer overwrite (Findings D1 and D2). It is not injectable, so it needs module mocking or a refactor to a factory like `createJobPostingService`.
3. `savedSearchService`: owner scoping relies on the repository's `where` clauses, and nothing verifies them.
4. Concurrent review (Finding R1).
5. `handleRoute` behavior for non-Zod errors (Finding R2).

## Checks run for this documentation revision

The project's own suite (`npm test`, which runs `vitest run`) was **not** run. `node_modules` is absent and installing was out of scope.

Instead, pure logic was copied verbatim, with TypeScript types removed, into scratch `.mjs` files and run with Node's built-in runner (`node --test`, Node 22). Nothing was installed. Results: **11 tests, 11 passed, 0 failed.**

| Scratch check | Source copied | Result |
| --- | --- | --- |
| `splitCsv` trims and drops empty items | `parse-job-posting-filters.ts:11-22` | pass |
| `hasOpenFlags`: only `"true"` is true; `1`, `TRUE`, and empty become false | `:31-34` | pass |
| EMPLOYER lacks all four read and review permissions | `permissions.ts:22-33` | pass |
| internal token guard fails closed on unset or empty env | `guards.ts:53-61` | pass |
| session token is 64 hex characters, and the hash differs from it | `session-cookie.ts:11-17` | pass |
| `MODERATION_QUEUE` forces `hasOpenFlags: true` | `savedSearchService.ts:21-33` | pass |
| approved, then flagged, becomes reviewable again | `jobPostingService.ts:18` + `moderationService.ts:37` | pass (confirms Finding D1) |
| `addDays(14)` gives 14 calendar days | `dateService.ts:1-5` | pass |
| concurrent approve and reject both succeed | `jobPostingService.ts:86-146` with a yielding fake repository | pass (confirms Finding R1) |
| sequential re-approve gives 409 | same | pass |
| the isolation-test mock is green even if `organizationId` is dropped | `tests/job-posting-data-isolation.test.ts:13` pattern | pass (confirms the weakness above) |

These checks exercise copies, not the imported modules. They prove the logic as written at the cited lines. They would not catch a later edit to the source, which is the job of the real Vitest suite.

## Test-writing ladder

1. **Goal:** make the isolation test meaningful. **Check:** add a `toHaveBeenCalledWith` assertion. Then temporarily remove `organizationId` from `jobPostingService.ts:77` and confirm the test fails.
2. **Goal:** pin the 409 path's side effects. **Check:** assert `updateReview` and `auditLogRepository.create` have zero calls after the rejected approve.
3. **Goal:** cover rejection. **Check:** a table test over all six statuses. Expect 409 for every status except `SUBMITTED` and `FLAGGED`.
4. **Goal:** make moderation testable. **Check:** refactor `moderationService` into `createModerationService(deps)` without changing behavior. Then write a test that flagging an `APPROVED` posting calls `updateReview` with `status: "FLAGGED"`, which documents D1 as either intended or a bug.
5. **Goal:** prove R1 is fixed. **Check:** after switching to a conditional `updateMany`, the scratch race test should yield exactly one fulfilled result and one 409.

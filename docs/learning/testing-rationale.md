# Testing Rationale

`tests/auth-authorization.test.ts` — `rejects a support analyst from a review-only action with 403`

This is worth testing because role drift is one of the easiest ways to create a privilege escalation bug in an internal tool. The test targets `assertPermissionForUser()` in `src/lib/auth/guards.ts`, which is the reusable authorization seam behind protected routes. A more complete production suite would add request-level coverage for `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts`, plus session-backed tests proving the same `403` is returned over HTTP and not just from the guard helper.

`tests/job-posting-validation.test.ts` — `rejects salary ranges where the minimum exceeds the maximum`

This matters because malformed employer submissions should fail before they can enter the review queue or corrupt reporting assumptions. The test targets `employerJobPostingCreateSchema` in `src/lib/validation/jobPostingSchemas.ts`, which is the real validation boundary for every caller. A more complete production suite would add more bad-input cases: missing description length, unknown employment types, and malformed JSON payloads at the route level.

`tests/job-posting-state-transition.test.ts` — `rejects approving a posting that is already approved`

This guards against duplicate processing and retry bugs, especially when users double-click buttons or clients retry failed requests. The test hits `approveJobPosting()` in `src/services/jobPostingService.ts`, which is where the state machine actually lives. A more complete production suite would test every allowed and disallowed transition pair, plus concurrent review attempts against the same posting.

`tests/job-posting-data-isolation.test.ts` — `does not return a posting when an employer asks for another organization's job`

This matters because ownership leaks are quiet and severe: the system can appear functional while returning someone else's data. The test targets `getEmployerJobPosting()` in `src/services/jobPostingService.ts`, which depends on the scoped repository method `findByIdForOrganization()` in `src/repositories/jobPostingRepository.ts`. A more complete production suite would include repository-level integration tests against a real database and route-level tests proving an authenticated employer still gets `404` or `403` when reaching across organization boundaries.

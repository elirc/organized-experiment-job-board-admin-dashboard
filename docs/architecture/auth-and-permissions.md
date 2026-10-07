# Auth And Permissions

Session creation starts in `src/app/api/auth/session/route.ts` inside `POST()`. The request body is validated by `signInSchema` from `src/lib/validation/authSchemas.ts`, then `authService.signIn()` in `src/services/authService.ts` looks up the user through `userRepository.findByEmail()` and writes a hashed session through `sessionRepository.create()`. The raw token is only written to the cookie in the route file; the database stores the hash created by `hashSessionToken()` in `src/lib/auth/session-cookie.ts`.

Session verification happens in `src/lib/auth/session.ts` inside `getRequestSessionUser()`. That function reads the `job-board-session` cookie, hashes it, and calls `sessionRepository.findActiveByTokenHash()`. Expiration is enforced in the repository query, not just at the cookie layer, so stale browser cookies do not become valid sessions.

Route-level auth is centralized in `src/lib/auth/guards.ts`:

- `requireSessionUser()` rejects unauthenticated requests with `ApiError(401, ...)`.
- `assertPermissionForUser()` and `requirePermission()` enforce role-based access with `ApiError(403, ...)`.
- `requireEmployerMembership()` adds the extra ownership rule that an `EMPLOYER` must also have an `organizationId`.
- `requireInternalJobToken()` protects the background digest route in `src/app/api/internal/saved-search-digests/run/route.ts`.

The permission matrix lives in `src/lib/constants/permissions.ts`. That file is the single reviewable source for role capabilities:

- `adminJobsRead` allows `PLATFORM_ADMIN`, `MODERATOR`, and `SUPPORT_ANALYST`
- `adminJobsReview` allows `PLATFORM_ADMIN` and `MODERATOR`
- `moderationManage` allows `PLATFORM_ADMIN` and `MODERATOR`
- `savedSearchManage` allows `PLATFORM_ADMIN`, `MODERATOR`, and `SUPPORT_ANALYST`
- `employerJobPostingWrite` allows `EMPLOYER`

Examples of permission enforcement in real routes:

- `src/app/api/admin/job-postings/route.ts` calls `requirePermission(request, "adminJobsRead")` before loading queue data.
- `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts` calls `requirePermission(request, "adminJobsReview")` before `jobPostingService.approveJobPosting()`.
- `src/app/api/admin/job-postings/[jobPostingId]/moderation-flags/route.ts` calls `requirePermission(request, "moderationManage")` before `moderationService.createFlag()`.
- `src/app/api/admin/saved-searches/route.ts` calls `requirePermission(request, "savedSearchManage")` before owner-scoped saved search reads and writes.

Ownership scoping is explicit even without full multi-tenancy. The strongest example is `src/repositories/jobPostingRepository.ts` inside `findByIdForOrganization()` (`:62-71`), where the query includes both `id` and `organizationId`. `src/services/jobPostingService.ts` wraps it in `getEmployerJobPosting()` (`:76-84`). **Correction:** no route calls `getEmployerJobPosting()`. A search of `src` finds only its definition. The only caller is `tests/job-posting-data-isolation.test.ts`. The scoped read is a prepared seam, not a live protection. Employer isolation holds today for a different reason, explained below.

Also absent from the original list: the matrix defines a sixth permission, `internalJobsRun: ["PLATFORM_ADMIN"]` (`src/lib/constants/permissions.ts:28`). Nothing checks it. The internal digest route authenticates with a shared header token instead (see "Internal digest route" below).

What would change to add true multi-tenancy:

- Add `tenantId` to tenant-owned models in `prisma/schema.prisma`, not just `organizationId`.
- Extend `SessionUser` in `src/types/domain.ts` and `getRequestSessionUser()` in `src/lib/auth/session.ts` to carry `tenantId`.
- Add tenant-scoped repository methods alongside existing ownership-scoped ones, then force tenant-aware service calls the same way `findByIdForOrganization()` is used today.
- Expand `src/lib/auth/guards.ts` to distinguish platform roles from tenant roles rather than treating all staff as global platform users.

## Sign-in, line by line

1. `src/app/api/auth/session/route.ts:25` parses `{ email }` with `signInSchema`. That schema is a trimmed, non-empty email (`src/lib/validation/authSchemas.ts:13-15`). No password, code, or other secret is accepted.
2. `:26` calls `authService.signIn(body.email)`.
3. `src/services/authService.ts:18` looks up the user with `userRepository.findByEmail()`. If the email is unknown, `:20-22` throws `ApiError(404, "No user found for that email")`.
4. `:24` creates 32 random bytes as hex (`src/lib/auth/session-cookie.ts:11-13`). `:25` sets expiry with `addDays(new Date(), 14)`.
5. `:27-31` stores only `hashSessionToken(rawToken)`, a SHA-256 hex digest (`session-cookie.ts:15-17`).
6. `:33-41` writes a `SESSION_CREATED` audit row. Note `entityId: user.id` (`:37`): the audit row records the user's id, not the session's id, so you cannot tell from the audit log which session row was issued.
7. Back in the route, `:30-38` sets the cookie: `httpOnly`, `sameSite: "lax"`, `secure` only in production, `expires` equal to the DB expiry, `path: "/"`. The response body is `{ user }` with status 201 (`:27`).

### Finding A1: sign-in has no credential check (severity: critical outside a demo)

Steps 1-7 are the whole flow. Anyone who can reach `POST /api/auth/session` and knows an email gets a session for that user. That includes `admin@jobboard.local`, a `PLATFORM_ADMIN` from `prisma/seed.ts:16-20`. The four seeded emails are hard-coded in the UI as clickable buttons (`src/components/admin/SessionPanel.tsx:8-13`).

The hashed-token design (steps 4-5) protects against a leaked `Session` table. It does nothing against this front door. The build journal's Decision 2 ("custom hashed-cookie session ... reduce blast radius") describes token storage, not authentication. The docs never stated that this is a demo-only, passwordless login, and they should have.

- **Evidence:** `authService.ts:17-47`. The only input is `email`, and the only failure is "user not found".
- **Secondary effect: user enumeration.** An unknown email returns 404 with a distinct message (`authService.ts:20-22`). A known email returns 201. There is no rate limit anywhere in `src`.
- **What a fix needs:** a real credential (password hash, magic-link token, or OIDC), a generic failure message, and throttling. Until then, treat every role boundary below as "enforced against honest clients only".

### Session resolution

`getRequestSessionUser()` (`src/lib/auth/session.ts:17-39`) reads the cookie named by `SESSION_COOKIE_NAME`. It defaults to `job-board-session` and can be overridden by an environment variable (`:15`). It hashes the cookie value and calls `findActiveByTokenHash()`. The `expiresAt: { gt: new Date() }` predicate is part of the query (`src/repositories/sessionRepository.ts:18-30`), so expiry is enforced server-side as the docs claim.

Gaps worth knowing:

- Role and organization are read live from the `User` row on every request (`session.ts:32-38`). A role change takes effect immediately for existing sessions. That is a strength.
- Sign-out deletes the matching row (`authService.ts:50-56`, `sessionRepository.ts:32-38`) and is not audited.
- Expired sessions are never deleted. The `@@index([expiresAt])` on `Session` (`prisma/schema.prisma:116`) suggests a cleanup job, but none exists.
- There is no "sign out everywhere" path. A user can hold any number of concurrent sessions.

### CSRF posture

There is no CSRF token. Mutations rely on `sameSite: "lax"` (`route.ts:34`). Browsers do not send a lax cookie on cross-site `POST`, `PATCH`, or `DELETE` subrequests, so this is a reasonable baseline. It is not defense in depth: route handlers call `request.json()` without checking `Content-Type`, and nothing checks `Origin`. Treat this as an assessment, not a tested attack.

## Guards, line by line

| Guard | File:line | Failure |
| --- | --- | --- |
| `assertPermissionForUser(user, permission)` | `src/lib/auth/guards.ts:16-22` | `ApiError(403, "Insufficient permissions")` |
| `requireSessionUser(request)` | `:24-32` | `ApiError(401, "Authentication required")` |
| `requirePermission(request, permission)` | `:34-40` | 401, then 403 |
| `requireEmployerMembership(request)` | `:42-51` | 401, 403 (role), then 403 "Employer account must belong to an organization" |
| `requireInternalJobToken(request)` | `:53-62` | `ApiError(401, "Invalid internal job token")` |

`roleHasPermission()` (`src/lib/constants/permissions.ts:31-33`) is a plain `includes()` against the matrix at `:22-29`. Because `permissionMatrix` is typed `Record<Permission, UserRole[]>`, TypeScript forces every permission key to have an entry. A route cannot ask for a permission that is missing from the matrix.

## Employer data isolation: what actually holds

The question for review is whether an employer can see or edit another organization's postings. The answer is no, but not because of `findByIdForOrganization()`:

- **Writes:** the only employer route is `POST /api/employer/job-postings`. The service takes `organizationId` and `submittedById` from the session (`src/services/jobPostingService.ts:44-46`), never from the body. `employerJobPostingCreateSchema` (`src/lib/validation/jobPostingSchemas.ts:27-48`) has no `organizationId` field. Zod's default object parsing strips unknown keys, so a smuggled `organizationId` is dropped.
- **Edits:** no employer update or delete route exists.
- **Reads:** `EMPLOYER` appears only under `employerJobPostingWrite` (`permissions.ts:27`). Every read route requires `adminJobsRead` or `savedSearchManage`, so an employer gets 403 on all of them.

The consequence is that employers cannot read even their own postings. The `201` response from submission is the only time an employer sees a posting. The isolation story is "no read surface", and the scoped repository method is unexercised by HTTP. Adding an employer read route that calls `getEmployerJobPosting()` is the intended next step. That route would need its own route-level test, because the existing unit test cannot catch a dropped `organizationId` (see `testing-rationale.md`).

Staff roles are global. `GET /api/admin/job-postings?organizationId=...` is a staff filter (`src/lib/queries/jobPostingFilters.ts:28-30`), not a tenancy boundary.

## Internal digest route

`POST /api/internal/saved-search-digests/run` calls `requireInternalJobToken(request)` before any work (`src/app/api/internal/saved-search-digests/run/route.ts:18`). The guard (`guards.ts:53-61`):

- reads header `x-internal-job-token` and env `INTERNAL_JOB_TOKEN`;
- **fails closed**: `!expectedToken` rejects when the env var is unset or empty, so a missing secret cannot open the route;
- compares with `!==`, which is not constant-time. On a network endpoint the timing signal is small. `crypto.timingSafeEqual` on equal-length buffers would close it.

So the internal route is protected. It is not protected by a session or by the `internalJobsRun` permission, and a signed-in `PLATFORM_ADMIN` cannot trigger it from the browser. No `.env.example` ships with the repo, so `INTERNAL_JOB_TOKEN` and `DATABASE_URL` are documented only in code (`guards.ts:55`, `prisma/schema.prisma:13`).

The response body lists `ownerEmail` for every saved search (`src/services/savedSearchService.ts:192-196`). Any holder of the job token can enumerate staff emails.

## Saved-search ownership

Every saved-search path is scoped by `ownerId` at the repository:

| Operation | Service line | Repository predicate |
| --- | --- | --- |
| list | `savedSearchService.ts:36-38` | `where: { ownerId }` (`savedSearchRepository.ts:14`) |
| update | `:72` then `:82-86` | `findFirst { id, ownerId }` (`:31-34`), `updateMany { id, ownerId }` (`:77-81`) |
| delete | `:99` | `deleteMany { id, ownerId }` (`:87-91`), `count === 0` becomes 404 (`service :101-103`) |
| run | `:116` | `findFirst { id, ownerId }` |

Another user's id returns 404, not 403, so ids do not leak existence. Two caveats:

1. `runByOwner()` takes `source` from the request body. `runSavedSearchSchema` allows `"SCHEDULED"` (`src/lib/validation/savedSearchSchemas.ts:34-36`), so a staff user can label a manual run as scheduled in both `SavedSearchRun.source` and the audit metadata (`savedSearchService.ts:133`, `:152`).
2. The scheduled digest runs every user's searches (`savedSearchRepository.ts:47-53`) without re-checking the owner's current role. If a staff user is later demoted to `EMPLOYER`, their searches keep running at full admin visibility. The results are stored as id snapshots that the demoted user cannot read back, because the list route needs `savedSearchManage`. The work still happens.

## Check ladder

Each rung has a Goal and a Check. "Run" means the check was executed for this doc revision. "Reading" means it is answered by reading the cited lines.

1. **Goal:** confirm that EMPLOYER has no read permission. **Check (run):** a scratch copy of the matrix in `permissions.ts:22-33`, tested with `node --test`, asserts `roleHasPermission("EMPLOYER", p) === false` for `adminJobsRead`, `adminJobsReview`, `moderationManage`, and `savedSearchManage`. Result: pass.
2. **Goal:** confirm the internal guard fails closed. **Check (run):** a scratch copy of `guards.ts:53-61` with a `Headers` object and an injected env. Result: rejects for unset env, empty env, and wrong token, and accepts the exact token.
3. **Goal:** confirm token storage is one-way. **Check (run):** a scratch copy of `session-cookie.ts:11-17`. Result: the raw token is 64 hex characters, the hash is deterministic, and hash and raw differ.
4. **Goal:** find every caller of `getEmployerJobPosting`. **Check (reading):** search `src` for the name. Result: definition only.
5. **Goal:** decide what a stolen cookie is worth. **Check (reading):** `authService.ts:25` sets 14 days, and `session.ts` has no idle timeout. Answer: up to 14 days of full access.
6. **Goal (stretch):** write the employer read route. **Check:** your route must call `requireEmployerMembership`, then `getEmployerJobPosting(id, sessionUser.organizationId)`. Prove with a fake repository that records its arguments that `organizationId` reaches the repository.

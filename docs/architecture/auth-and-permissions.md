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

Ownership scoping is explicit even without full multi-tenancy. The strongest example is `src/repositories/jobPostingRepository.ts` inside `findByIdForOrganization()`, where the query includes both `id` and `organizationId`. `src/services/jobPostingService.ts` then uses that repository method from `getEmployerJobPosting()` so employer-facing reads cannot accidentally load another organization's posting.

What would change to add true multi-tenancy:

- Add `tenantId` to tenant-owned models in `prisma/schema.prisma`, not just `organizationId`.
- Extend `SessionUser` in `src/types/domain.ts` and `getRequestSessionUser()` in `src/lib/auth/session.ts` to carry `tenantId`.
- Add tenant-scoped repository methods alongside existing ownership-scoped ones, then force tenant-aware service calls the same way `findByIdForOrganization()` is used today.
- Expand `src/lib/auth/guards.ts` to distinguish platform roles from tenant roles rather than treating all staff as global platform users.

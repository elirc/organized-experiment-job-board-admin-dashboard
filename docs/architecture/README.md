# Architecture Overview

This project is a single-platform job board admin dashboard built for backend-oriented CRUD learning. Employers submit job postings, internal staff review and moderate them, and staff can persist owner-scoped saved searches that run manually or through an internal digest path.

The top-level folders map to clear layers:

- `src/app` holds the Next.js entry points. API handlers such as `src/app/api/admin/job-postings/route.ts` stay thin and pages such as `src/app/admin/job-postings/page.tsx` compose UI panels.
- `src/lib` holds cross-cutting boundaries. `src/lib/auth/guards.ts` owns route guards, `src/lib/validation/jobPostingSchemas.ts` owns request validation, and `src/lib/http/handle-route.ts` standardizes JSON error responses.
- `src/services` owns business workflows. `src/services/jobPostingService.ts` controls submission and review transitions, `src/services/moderationService.ts` owns flag lifecycle rules, and `src/services/savedSearchService.ts` owns saved search CRUD plus execution.
- `src/repositories` owns Prisma reads and writes. `src/repositories/jobPostingRepository.ts` issues queue queries, `src/repositories/savedSearchRepository.ts` enforces owner-scoped saved search reads and writes, and `src/repositories/sessionRepository.ts` resolves hashed sessions.
- `prisma/schema.prisma` defines the database model and relationships. `prisma/seed.ts` creates demo users and a sample submitted job posting for the dashboard flow.
- `src/components` and `src/hooks` form the thin frontend layer. `src/hooks/useAdminJobPostings.ts` calls the REST endpoints, while components such as `src/components/admin/AdminJobPostingsPanel.tsx` render data and trigger mutations without owning business rules.
- `tests` contains focused boundary tests. `tests/auth-authorization.test.ts` verifies role rejection, and `tests/job-posting-state-transition.test.ts` verifies workflow enforcement in the service layer.

Why Prisma over Drizzle matters here:

- Prisma makes the entity graph in `prisma/schema.prisma` easy to scan for a learner who is still building instinct for relational modeling.
- The repository layer in `src/repositories/*.ts` can stay compact, which keeps the teaching surface focused on service boundaries, auth, and workflow transitions instead of SQL composition mechanics.
- The tradeoff is less explicit SQL control than Drizzle. For a query-heavy analytics product, Drizzle could be the better fit. For this CRUD-heavy admin product, Prisma is the better default because the domain model and repository ownership are the main lessons.

Multi-tenancy does not apply as a first-class architecture here. The system is modeled as one platform operator with internal staff roles and organization-owned employer content. Ownership still exists, and the row-level scoping lives in `src/repositories/jobPostingRepository.ts` inside `findByIdForOrganization()` so full tenant scoping could be layered in later without rewriting the service layer. Correction: no HTTP route calls that method today. The employer side has one route, `POST /api/employer/job-postings`, and employers have no read path at all (see "Employer data isolation" in `auth-and-permissions.md`).

## Route inventory (verified against `src/app/api`)

Every handler wraps its body in `handleRoute()` (`src/lib/http/handle-route.ts:16-47`). The guard named below is the first statement inside that wrapper.

| Method and path | File | Guard (file:line) | Service or repository called |
| --- | --- | --- | --- |
| `GET /api/auth/session` | `src/app/api/auth/session/route.ts` | none; returns `null` user when signed out (`:16-21`) | `getRequestSessionUser()` |
| `POST /api/auth/session` | same | none, email-only sign-in (`:23-42`) | `authService.signIn()` |
| `DELETE /api/auth/session` | same | none (`:44-62`) | `authService.signOut()` |
| `POST /api/employer/job-postings` | `src/app/api/employer/job-postings/route.ts` | `requireEmployerMembership` (`:18`) | `jobPostingService.submitEmployerJobPosting()` |
| `GET /api/admin/job-postings` | `src/app/api/admin/job-postings/route.ts` | `adminJobsRead` (`:18`) | `listAdminJobPostings()` + `getAdminSummary()` |
| `GET /api/admin/job-postings/[jobPostingId]` | `.../[jobPostingId]/route.ts` | `adminJobsRead` (`:21`) | `jobPostingRepository.findById()` directly (`:23`), no service |
| `POST .../[jobPostingId]/approve` | `.../approve/route.ts` | `adminJobsReview` (`:21`) | `approveJobPosting()` |
| `POST .../[jobPostingId]/reject` | `.../reject/route.ts` | `adminJobsReview` (`:21`) | `rejectJobPosting()` |
| `POST .../[jobPostingId]/moderation-flags` | `.../moderation-flags/route.ts` | `moderationManage` (`:21`) | `moderationService.createFlag()` |
| `POST .../moderation-flags/[flagId]/resolve` | `.../resolve/route.ts` | `moderationManage` (`:21`) | `moderationService.resolveFlag()` |
| `GET /api/admin/moderation-queue` | `src/app/api/admin/moderation-queue/route.ts` | `adminJobsRead` (`:17`) | `listModerationQueue()` |
| `GET`/`POST /api/admin/saved-searches` | `src/app/api/admin/saved-searches/route.ts` | `savedSearchManage` (`:18`, `:28`) | `listByOwner()` / `create()` |
| `PATCH`/`DELETE .../saved-searches/[savedSearchId]` | `.../[savedSearchId]/route.ts` | `savedSearchManage` (`:21`, `:39`) | `update()` / `delete()` |
| `POST .../saved-searches/[savedSearchId]/run` | `.../run/route.ts` | `savedSearchManage` (`:21`) | `runByOwner()` |
| `POST /api/internal/saved-search-digests/run` | `src/app/api/internal/saved-search-digests/run/route.ts` | `requireInternalJobToken` (`:18`) | `runSavedSearchDigests()` |

There are 13 route files and 17 exported handlers. Two observations come straight from the table:

1. `GET /api/admin/job-postings/[jobPostingId]` is the only handler that skips the service layer and calls a repository directly. It is a read, so no workflow rule is bypassed, but it contradicts the build journal's "services are the sole owners" wording for reads.
2. The `/admin/*` pages are not guarded on the server. `src/app/admin/layout.tsx:3-5` returns `children` with no session check. A signed-out visitor gets the page shell, and the API calls behind it return 401. That is acceptable only because every API handler guards itself.

## What the code does not do (verified gaps)

These protections are absent in the code. Earlier wording in these docs suggested some of them. Each one is expanded in the linked doc.

- **There is no credential check at sign-in.** `POST /api/auth/session` with a known email issues a 14-day session for that user, including `PLATFORM_ADMIN` (`src/services/authService.ts:17-47`). The seeded emails are printed in the UI (`src/components/admin/SessionPanel.tsx:8-13`). See `auth-and-permissions.md`.
- **No write runs inside a transaction.** No file under `src` calls `$transaction`. Every workflow is a sequence of independent awaits: state change, then audit row. See `domain-model.md`.
- **Review transitions are check-then-act.** `approveJobPosting()` reads the status (`src/services/jobPostingService.ts:87-95`) and then updates by `id` alone (`src/repositories/jobPostingRepository.ts:90-91`). Two concurrent reviewers can both succeed. See `request-lifecycle.md`.
- **No employer read route exists.** The organization-scoped read is only reached from a unit test. See `auth-and-permissions.md`.
- **Malformed JSON returns 500, not 400.** `await request.json()` throws a `SyntaxError`, which is neither a `ZodError` nor an `ApiError`, so it falls through to `handle-route.ts:40-45`. See `request-lifecycle.md`.

## Sibling implementation

The sibling repository `organized-experiment-job-board-admin-dashboard-ww55` implements the same product brief differently. It uses `/api/postings`, `/api/moderation`, and `/api/saved-searches` routes and wraps writes in a `unitOfWork` helper built on Prisma `$transaction`. Read it as a contrasting design, not as a copy of this one.

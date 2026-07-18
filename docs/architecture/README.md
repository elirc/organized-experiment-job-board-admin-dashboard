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

Multi-tenancy does not apply as a first-class architecture here. The system is modeled as one platform operator with internal staff roles and organization-owned employer content. Ownership still exists, and the row-level scoping lives in `src/repositories/jobPostingRepository.ts` inside `findByIdForOrganization()` so full tenant scoping could be layered in later without rewriting the service layer.

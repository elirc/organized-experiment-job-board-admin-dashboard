# Build Journal

## Project Summary

This project is a job board admin dashboard for internal staff who review employer-submitted postings, moderate risky content, and save operational searches. The architecture is intentionally backend-heavy: REST routes in `src/app/api`, request validation in `src/lib/validation`, auth and RBAC in `src/lib/auth`, business rules in `src/services`, and persistence in `src/repositories`. Multi-tenancy is not first-class because this models one platform operator, but organization ownership is explicit so tenant scoping could be layered in later.

## Stack Choice

- `Next.js + React + TypeScript` for the full-stack app shell and route handlers.
- `PostgreSQL + Prisma` because the learning goal is clear relational modeling and service/repository boundaries rather than hand-built SQL composition.
- `Tailwind` for quick but structured UI styling.
- `Zod` for explicit request and persisted-filter validation.
- `React Query` for thin frontend data orchestration.
- `REST` instead of tRPC because this project is teaching request boundaries, route-level auth, and transport-agnostic service design.

## Stage 1 — Project framing
- Built: The domain framing and architecture plan reflected in `docs/architecture/README.md`.
- Decision: Treat the product as a single platform with organization ownership, not full multi-tenancy.
- Why: The requirements focused on admin workflows and RBAC, so full tenant isolation would add complexity without improving the main lesson.

## Stage 2 — Data model and schema
- Built: `prisma/schema.prisma` and `prisma/seed.ts`.
- Decision: Model `JobPosting`, `ModerationFlag`, `SavedSearch`, `SavedSearchRun`, `Session`, and `AuditLog` as first-class entities.
- Why: These are the core operational objects needed to explain workflow state, auth, and auditing in a realistic CRUD system.

## Stage 3 — Auth and permission boundary
- Built: `src/lib/auth/session-cookie.ts`, `src/lib/auth/session.ts`, `src/lib/auth/guards.ts`, and `src/lib/constants/permissions.ts`.
- Decision: Use a custom cookie-backed session with hashed tokens.
- Why: It makes the auth mechanics visible to a learner and keeps authorization independent from any vendor-specific auth package.

## Stage 4 — Validation and route edge
- Built: `src/lib/validation/*.ts`, `src/lib/http/api-error.ts`, `src/lib/http/handle-route.ts`, and `src/lib/http/parse-job-posting-filters.ts`.
- Decision: Keep route handlers thin and let `handleRoute()` own error translation.
- Why: This keeps request traces easy to follow and avoids repeating error/validation boilerplate in every handler.

## Stage 5 — Repository layer
- Built: `src/repositories/*.ts` and `src/lib/db/prisma.ts`.
- Decision: Put every Prisma query behind a named repository method.
- Why: Reviewers need a single place to inspect scoping and query shape instead of hunting through route handlers and components.

## Stage 6 — Service layer and workflow rules
- Built: `src/services/jobPostingService.ts`, `src/services/moderationService.ts`, `src/services/savedSearchService.ts`, and `src/services/authService.ts`.
- Decision: Make services the sole owners of status transitions, audit logging, and saved search execution.
- Why: This is the main architectural move that separates backend product engineering from tutorial-style file sprawl.

## Stage 7 — HTTP API surface
- Built: `src/app/api/**/route.ts` files for auth, admin job posting review, moderation, saved searches, employer submission, and internal digests.
- Decision: Use REST routes rather than tRPC.
- Why: The explicit request boundary makes auth, validation, and service calls visible in a way that teaches stronger codebase reading habits.

## Stage 8 — Admin UI
- Built: `src/components/admin/*.tsx`, `src/components/layout/AdminShell.tsx`, `src/hooks/*.ts`, and `src/app/admin/**/page.tsx`.
- Decision: Keep the UI thin and mutation-oriented rather than putting domain rules inside components.
- Why: The frontend should help you trace backend flows, not hide them.

## Stage 9 — Tests
- Built: `tests/auth-authorization.test.ts`, `tests/job-posting-validation.test.ts`, `tests/job-posting-state-transition.test.ts`, and `tests/job-posting-data-isolation.test.ts`.
- Decision: Favor narrow service and guard tests over broad integration scaffolding.
- Why: The main goal is to verify the architecture’s highest-risk boundaries without needing a full installed runtime for this learning workspace.

## Stage 10 — Documentation pass
- Built: Everything under `docs/architecture` and `docs/learning`.
- Decision: Make docs flow-oriented and file-anchored rather than abstract.
- Why: The user asked to learn how stronger engineers read real code, so the docs had to point back into actual files and functions.

## Major Decision Log

### Decision 1 — Data access architecture
Why this matters: This decides whether business rules and query rules stay reviewable as the codebase grows.

Options:
- Direct Prisma calls in route handlers
  - Pros: Fast to write, fewer files at first.
  - Cons: Query scope, auth assumptions, and workflow rules scatter immediately.
  - Future pain: Security reviews become expensive because logic is spread everywhere.
- Services only, no repositories
  - Pros: Fewer layers than a full service/repository split.
  - Cons: Services start mixing business rules with query details.
  - Future pain: Harder to swap query shape or enforce scoping consistently.
- Service + repository split
  - Pros: Clear workflow ownership in `src/services` and clear database ownership in `src/repositories`.
  - Cons: More files up front.
  - Future pain: Lower, because queries and rules evolve independently.

Choice: Service + repository split.

Why this won: The project is teaching backend product architecture, and this split makes request flow traceable from route to service to repository without magical abstractions.

What engineers notice:
- Junior: “This is more files than necessary.”
- Mid: “The layers make tests and code review easier.”
- Senior: “This is where security and workflow drift are prevented over time.”

### Decision 2 — Auth approach
Why this matters: Auth sets the shape of every protected request and determines whether permission checks remain explicit.

Options:
- NextAuth/Auth.js
  - Pros: Mature ecosystem and provider support.
  - Cons: More framework-specific ceremony for a learning-first CRUD app.
  - Future pain: The actual session mechanics become harder to inspect for a learner.
- Clerk or another hosted provider
  - Pros: Fast to launch in production.
  - Cons: Hides core auth concerns behind vendor abstractions.
  - Future pain: Less educational value for understanding cookie, session, and RBAC boundaries.
- Custom hashed-cookie session
  - Pros: Very explicit, small enough to study, and keeps permission checks framework-agnostic.
  - Cons: More code to write by hand.
  - Future pain: Good for learning; in a larger production app you would evaluate managed auth again.

Choice: Custom hashed-cookie session in `src/services/authService.ts`, `src/lib/auth/session.ts`, and `src/lib/auth/guards.ts`.

Why this won: The auth flow is easy to trace end-to-end, and the permission boundary stays independent from any vendor.

What engineers notice:
- Junior: “Why not just install auth?”
- Mid: “This keeps the session and RBAC boundary very explicit.”
- Senior: “The cookie/token split and hashed storage reduce blast radius while keeping migration options open.”

### Decision 3 — Multi-tenancy or not
Why this matters: Tenant strategy changes the data model, query patterns, and authorization shape.

Options:
- Full multi-tenancy now
  - Pros: Future-ready tenant boundary from day one.
  - Cons: Adds tenant-aware auth and query complexity that the requirements did not demand.
  - Future pain: More concepts compete with the core workflow lesson.
- Single platform with organization ownership
  - Pros: Matches the current product scope while still teaching row-level data isolation.
  - Cons: Not a full tenant isolation model.
  - Future pain: Requires a later tenant id pass if the product becomes B2B multi-tenant.

Choice: Single platform with organization ownership, documented in `docs/architecture/auth-and-permissions.md`.

Why this won: The product is primarily about platform staff workflow, and organization ownership already teaches the most important isolation pattern.

What engineers notice:
- Junior: “Organization ownership looks close enough to tenancy.”
- Mid: “It is similar, but the role model is still global platform staff.”
- Senior: “Good call to avoid premature tenant complexity while keeping repository scoping explicit.”

### Decision 4 — REST versus tRPC
Why this matters: Transport style changes how visible the system boundary is to a learner.

Options:
- tRPC
  - Pros: Excellent TypeScript ergonomics.
  - Cons: Collapses the transport boundary, which makes request lifecycle learning less explicit.
  - Future pain: Harder to teach raw HTTP auth and validation flow from route to service.
- REST
  - Pros: Clear HTTP edges, explicit routes, and easier request tracing.
  - Cons: More DTO shape repetition.
  - Future pain: Slightly more boilerplate, but better observability and portability.

Choice: REST routes under `src/app/api`.

Why this won: The teaching requirement explicitly asked to trace requests file by file, and REST makes that path obvious.

What engineers notice:
- Junior: “tRPC would feel faster.”
- Mid: “REST is helping the architecture stay visible.”
- Senior: “The service layer remains transport-agnostic, which matters if consumers expand later.”

## PR Slices

### Slice 1 — Schema, roles, and auth edge
- Purpose: Define the domain vocabulary, session model, and centralized permission matrix.
- Novel logic files: `prisma/schema.prisma`, `src/lib/constants/permissions.ts`, `src/lib/auth/session.ts`, `src/lib/auth/guards.ts`, `src/services/authService.ts`
- Reviewer checks:
  - `prisma/schema.prisma`: verify role/state enums and actor references are present.
  - `src/lib/auth/guards.ts`: verify 401 versus 403 behavior and employer membership enforcement.
  - `src/services/authService.ts`: verify raw tokens are never stored.
- Strong reviewer flag: A junior reviewer may accept role checks alone, but a stronger reviewer asks where ownership checks happen for employer actions.

### Slice 2 — Validation and route error boundary
- Purpose: Make input validation and JSON error translation explicit and reusable.
- Novel logic files: `src/lib/validation/jobPostingSchemas.ts`, `src/lib/validation/savedSearchSchemas.ts`, `src/lib/http/handle-route.ts`, `src/lib/http/parse-job-posting-filters.ts`
- Reviewer checks:
  - `src/lib/validation/jobPostingSchemas.ts`: verify the salary refinement and filter enums.
  - `src/lib/http/handle-route.ts`: verify `ApiError` and `ZodError` are translated consistently.
- Strong reviewer flag: A junior reviewer may approve UI-only validation, but a stronger reviewer insists the backend schema owns the rule.

### Slice 3 — Repositories and job posting workflow
- Purpose: Introduce repository ownership and the core posting state machine.
- Novel logic files: `src/repositories/jobPostingRepository.ts`, `src/services/jobPostingService.ts`, `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts`, `src/app/api/employer/job-postings/route.ts`
- Reviewer checks:
  - `src/repositories/jobPostingRepository.ts`: verify `findByIdForOrganization()` includes `organizationId`.
  - `src/services/jobPostingService.ts`: verify review transitions reject invalid current states.
  - `src/app/api/admin/job-postings/[jobPostingId]/approve/route.ts`: verify handler order stays guard → validation → service.
- Strong reviewer flag: A junior reviewer may approve direct repository writes from the route, but a stronger reviewer blocks that because it bypasses workflow rules.

### Slice 4 — Moderation and saved searches
- Purpose: Add child-entity moderation flows and persisted operational searches.
- Novel logic files: `src/services/moderationService.ts`, `src/repositories/moderationFlagRepository.ts`, `src/services/savedSearchService.ts`, `src/repositories/savedSearchRepository.ts`
- Reviewer checks:
  - `src/services/moderationService.ts`: verify resolving a flag does not silently approve the posting.
  - `src/services/savedSearchService.ts`: verify persisted filter JSON is re-validated before execution.
  - `src/repositories/savedSearchRepository.ts`: verify owner-scoped update and delete behavior.
- Strong reviewer flag: A junior reviewer may accept id-only saved search updates; a stronger reviewer asks where ownership is enforced on write paths.

### Slice 5 — UI, background path, and test coverage
- Purpose: Add thin React Query-powered admin pages, internal batch execution, and boundary tests.
- Novel logic files: `src/hooks/useAdminJobPostings.ts`, `src/hooks/useSavedSearches.ts`, `src/jobs/runSavedSearchDigests.ts`, `tests/*.test.ts`
- Reviewer checks:
  - `src/hooks/useAdminJobPostings.ts`: verify mutation success invalidates all affected queries.
  - `src/jobs/runSavedSearchDigests.ts`: verify the background entry point stays thin.
  - `tests/job-posting-state-transition.test.ts`: verify the invalid transition is asserted at the service layer.
- Strong reviewer flag: A junior reviewer may ignore cache invalidation or boundary tests because “the app still works locally”; a stronger reviewer knows stale data and missing tests become production issues fast.

## Post-build review: where the shipped code diverges from this journal

A later code review checked each decision and slice above against the code. The journal records intent. This section records what shipped, so readers do not take the intent as fact.

### Decision 2 (auth) as shipped
The custom session is half-built. Token generation, hashing, cookie flags, and server-side expiry match the decision (`session-cookie.ts:11-17`, `authService.ts:24-31`, `sessionRepository.ts:18-30`). The credential check that a "custom auth" choice implies does not exist. `signIn(email)` succeeds for any existing email (`authService.ts:17-47`). The "Senior" line, "reduce blast radius", is true for a leaked sessions table and irrelevant to the front door. Before any non-local deployment, this decision has to be revisited: either add a credential or adopt the managed option the journal rejected.

### Stage 6 ("services are the sole owners of status transitions") as shipped
- Two services write `JobPosting.status`: `jobPostingService` with `reviewableStatuses`, and `moderationService.createFlag` with its own rule (`moderationService.ts:37-45`).
- One route reads postings without a service (`src/app/api/admin/job-postings/[jobPostingId]/route.ts:23`).
- "Owns audit logging" is true per method, but no method is atomic. No `$transaction` exists in `src`.

### Stage 9 (tests) as shipped
Four tests exist, one assertion each. Each test is analyzed in `testing-rationale.md`. The isolation test passes even if the isolation is removed.

### Slice reviewer checks, re-run against the code

| Slice check | Holds? | Evidence |
| --- | --- | --- |
| Slice 1: verify 401 versus 403 behavior | yes | `guards.ts:27-29` (401), `:17-19` (403) |
| Slice 1: verify raw tokens are never stored | yes | `authService.ts:28` stores the hash |
| Slice 1: "where do ownership checks happen for employer actions" | partly | writes take org from the session (`jobPostingService.ts:45`); there are no employer reads to check |
| Slice 2: `ApiError` and `ZodError` translated consistently | yes, but | `SyntaxError` from bad JSON becomes 500 (`handle-route.ts:40-45`) |
| Slice 3: `findByIdForOrganization()` includes `organizationId` | yes | `jobPostingRepository.ts:64-68`, but no route uses it |
| Slice 3: review transitions reject invalid current states | sequentially yes; concurrently no | Finding R1 |
| Slice 4: resolving a flag does not silently approve | yes | `moderationService.ts:73-77` touches only the flag |
| Slice 4: owner-scoped update and delete | yes | `savedSearchRepository.ts:77-81`, `:87-91` |
| Slice 5: mutation success invalidates all affected queries | mostly | review mutations refresh three keys (`useAdminJobPostings.ts:48-54`); the employer submit mutation invalidates nothing (`EmployerSubmissionPanel.tsx:17-30`), which is harmless today because employers cannot see the queue |

### Things the journal never mentioned that a reviewer should know
- `INTERNAL_JOB_TOKEN`, `DATABASE_URL`, and the optional `SESSION_COOKIE_NAME` are read from the environment (`guards.ts:55`, `schema.prisma:13`, `session.ts:15`), and no `.env.example` documents them.
- The digest is triggered only over HTTP. No scheduler configuration exists in the repo.
- `next` is pinned to `^15.0.0`, while route handlers type `params` synchronously. See Note R3 in `docs/architecture/request-lifecycle.md`; whether this breaks the build is unverified.

# Domain Model

```mermaid
erDiagram
  Organization ||--o{ User : has
  Organization ||--o{ JobPosting : owns
  User ||--o{ Session : authenticates
  User ||--o{ SavedSearch : owns
  User ||--o{ SavedSearchRun : triggers
  User ||--o{ JobPosting : submits
  User ||--o{ JobPosting : reviews
  User ||--o{ ModerationFlag : raises
  User ||--o{ ModerationFlag : resolves
  JobPosting ||--o{ ModerationFlag : has
  SavedSearch ||--o{ SavedSearchRun : records
  User ||--o{ AuditLog : writes
```

## Organization

- Schema/model: `prisma/schema.prisma` — `model Organization`
- Primary service owner: `src/services/jobPostingService.ts` because organization ownership is applied when `submitEmployerJobPosting()` creates a job posting and when `getEmployerJobPosting()` resolves organization-scoped reads.

## User

- Schema/model: `prisma/schema.prisma` — `model User`
- Primary service owner: `src/services/authService.ts` because `signIn()` resolves a user record and issues a session tied to that identity.

## Session

- Schema/model: `prisma/schema.prisma` — `model Session`
- Primary service owner: `src/services/authService.ts` because `signIn()` writes the session and `src/lib/auth/session.ts` later resolves it into a `SessionUser`.

## JobPosting

- Schema/model: `prisma/schema.prisma` — `model JobPosting`
- Primary service owner: `src/services/jobPostingService.ts` because `submitEmployerJobPosting()`, `approveJobPosting()`, and `rejectJobPosting()` own the posting lifecycle.

## ModerationFlag

- Schema/model: `prisma/schema.prisma` — `model ModerationFlag`
- Primary service owner: `src/services/moderationService.ts` because `createFlag()` and `resolveFlag()` own the child-entity moderation workflow.

## SavedSearch

- Schema/model: `prisma/schema.prisma` — `model SavedSearch`
- Primary service owner: `src/services/savedSearchService.ts` because `create()`, `update()`, `delete()`, and `runByOwner()` own the filter persistence and execution rules.

## SavedSearchRun

- Schema/model: `prisma/schema.prisma` — `model SavedSearchRun`
- Primary service owner: `src/services/savedSearchService.ts` because `runByOwner()` and `runScheduledDigests()` create run snapshots after search execution.

## AuditLog

- Schema/model: `prisma/schema.prisma` — `model AuditLog`
- Primary service owner: `src/repositories/auditLogRepository.ts` is the write boundary, but the actual business ownership is distributed across `src/services/authService.ts`, `src/services/jobPostingService.ts`, `src/services/moderationService.ts`, and `src/services/savedSearchService.ts` because each service writes its own audit records immediately after state changes.
- "Immediately after" means a separate `await`. It does not mean the same transaction. See "Audit atomicity" below.

## Schema anchors

| Model | `prisma/schema.prisma` lines | Notable constraints |
| --- | --- | --- |
| `Organization` | 78-86 | `slug @unique` |
| `User` | 88-105 | `email @unique`; `organizationId` nullable, so staff have none |
| `Session` | 107-117 | `tokenHash @unique`; cascade on user delete; indexes on `userId` and `expiresAt` |
| `JobPosting` | 119-144 | `status @default(DRAFT)` (`:130`); `Restrict` on org, submitter, and reviewer; indexes `[organizationId, status]`, `[submittedById]`, `[status, submittedAt]` |
| `ModerationFlag` | 146-163 | cascade with posting; `SetNull` on raiser and resolver |
| `SavedSearch` | 165-179 | `filters Json`; cascade on owner delete; index `[ownerId, scope]` |
| `SavedSearchRun` | 181-193 | `snapshot Json`; cascade with search |
| `AuditLog` | 195-207 | `actorId` nullable with `SetNull`; `entityType` is a free `String`, not an enum |

Delete semantics matter in this schema. Deleting a `User` who ever submitted or reviewed a posting is blocked by `onDelete: Restrict` (`:137-138`). Deleting a user who only owns saved searches cascades and removes the searches and their run history (`:175`, `:189`). Their audit rows survive with `actorId` set to null (`:203`), so the "who" is lost even though the "what" remains.

## Job posting state machine as implemented

The schema declares six statuses (`:23-30`). The code reaches four of them:

| From | Action | Write path (file:line) | To | Guard |
| --- | --- | --- | --- | --- |
| (none) | employer submit | `jobPostingRepository.createSubmittedJobPosting()` `:28-46` | `SUBMITTED` (`:41`) | role + org (`guards.ts:42-51`) |
| `SUBMITTED` or `FLAGGED` | approve | `jobPostingService.ts:97-102` | `APPROVED` | `reviewableStatuses` (`:18`, `:93-95`) |
| `SUBMITTED` or `FLAGGED` | reject | `jobPostingService.ts:128-133` | `REJECTED` | same set (`:124-126`) |
| any status except `REJECTED`/`ARCHIVED` | flag | `moderationService.ts:39-44` | `FLAGGED` | `:37` only |
| `REJECTED` or `ARCHIVED` | flag | flag row created; status unchanged | unchanged | none |
| any | resolve flag | `moderationFlagRepository.resolve()` | posting unchanged | flag must be OPEN and belong to the posting |

`DRAFT` and `ARCHIVED` are never written by application code. `DRAFT` is the column default, but `createSubmittedJobPosting()` always overrides it, and the seed writes `SUBMITTED` (`prisma/seed.ts:64`). Likewise, the `JOB_POSTING_CREATED` audit action (`schema.prisma:66`, `auditLogRepository.ts:16`) is never emitted.

### Finding D1: flagging is an unguarded transition, so an approved posting can be re-reviewed

`createFlag()` moves **any** non-rejected, non-archived posting to `FLAGGED`. That includes an `APPROVED` posting (`moderationService.ts:37`). `FLAGGED` is in `reviewableStatuses`, so a moderator can then reject a posting that was already approved. That may be the intended product behavior ("live posting gets reported"). It means "approved is final" is false, and the state-machine test (`tests/job-posting-state-transition.test.ts`) covers only the `APPROVED` to approve-again edge.

A scratch model of `jobPostingService.ts:18` plus `moderationService.ts:37`, run with `node --test`, confirms the following. `APPROVED` cannot be approved. Flagging `APPROVED` yields `FLAGGED`, which can then be approved or rejected. Flagging `REJECTED` leaves `REJECTED`. Flagging `DRAFT` yields `FLAGGED`.

### Finding D2: flagging overwrites the reviewer of record

The hold write reuses `updateReview()`. It passes `reviewedById: actor.id` (`moderationService.ts:42`), and the repository stamps `reviewedAt: new Date()` (`jobPostingRepository.ts:95`). If a moderator flags an approved posting, `reviewedById` and `reviewedAt` now name the flagger, and the approver is gone from the row. The audit log still has the `JOB_POSTING_APPROVED` event, so the history survives only there. A reviewer asking "who approved this?" must query `AuditLog`, not `JobPosting`.

### Finding D3: resolved flags never release the hold

`resolveFlag()` updates only the flag (`moderationService.ts:73-77`). The posting stays `FLAGGED` until someone approves or rejects it. This behavior is intentional and documented in the senior note at `:97`. Two consequences follow. The `countOpenByJobPosting()` helper (`moderationFlagRepository.ts:45-52`) exists but has no caller, so nothing computes "all flags resolved". And the moderation queue (`listQueue()`, `:54-71`) lists open flags, not held postings. A `FLAGGED` posting whose flags are all resolved disappears from the moderation queue. It is visible only in the posting queue, which by default filters `SUBMITTED,FLAGGED` (`src/components/admin/AdminJobPostingsPanel.tsx:10`).

## Audit atomicity

No call to `prisma.$transaction` exists anywhere in `src`. Each workflow issues its writes as independent statements:

| Workflow | Writes, in order | If the last write fails |
| --- | --- | --- |
| submit | posting create (`jobPostingService.ts:44-53`), audit (`:55-63`) | posting exists with no audit row; client sees 500 |
| approve or reject | `updateReview` (`:97-102` / `:128-133`), audit (`:104-112` / `:135-143`) | status changed, no audit |
| flag | flag create (`moderationService.ts:30-35`), posting hold (`:39-44`), audit (`:47-56`) | flag exists but posting not held, or held without audit |
| resolve | flag resolve (`:73-77`), audit (`:79-87`) | resolved with no audit |
| saved-search run | run row (`savedSearchService.ts:130-139`), `lastRunAt` (`:141-144`), audit (`:146-155`) | partial |
| digest | per search: run row (`:176-185`), `lastRunAt` (`:187-190`); **no audit at all** | earlier searches committed, later ones skipped |

The audit trail is best-effort. A wrapper such as `prisma.$transaction(async (tx) => ...)`, with repositories accepting a `tx` client, would make each row of this table all-or-nothing. The sibling repository takes that approach with its `unitOfWork` helper.

## JSON columns

`SavedSearch.filters` and `SavedSearchRun.snapshot` are `Json`. Filters are validated on the way in (`createSavedSearchSchema`, `savedSearchSchemas.ts:21-25`) and again on the way out (`savedSearchService.ts:122`, `:172`). Snapshots are never validated or read by any code path; they are write-only history.

The filter schema accepts a `reasons` array (`savedSearchSchemas.ts:17-19`), but `buildJobPostingWhereClause()` (`src/lib/queries/jobPostingFilters.ts:13-50`) never reads `reasons`. A saved search with `reasons: ["SPAM"]` returns the same matches as one without it. That is a silent no-op filter.

## Check ladder

1. **Goal:** list every status the app can write. **Check (reading):** search `src` for `status:`, and for `"APPROVED"` and the other literals. Expected: `SUBMITTED`, `APPROVED`, `REJECTED`, `FLAGGED`. You should not find `DRAFT` or `ARCHIVED` as a written value.
2. **Goal:** prove D1 without a database. **Check (run, pass):** model `reviewableStatuses` and the `:37` condition as pure functions, then assert flag-then-reject is allowed after approval.
3. **Goal:** decide which audit actions exist but are never emitted. **Check (reading):** compare `AuditAction` (`schema.prisma:64-76`) against every `action:` literal in `src/services`. Expected: `JOB_POSTING_CREATED` is unused. The digest path emits nothing, even though `SAVED_SEARCH_RUN` exists.
4. **Goal (design):** add `ARCHIVED`. **Check:** name the service method, its allowed from-states, its audit action (a new enum value is needed), and whether flagging an archived posting should still create a flag. Today it does (`moderationService.ts:30-35` runs before the `:37` check).

export const userRoles = [
  "PLATFORM_ADMIN",
  "MODERATOR",
  "SUPPORT_ANALYST",
  "EMPLOYER"
] as const;

export const jobPostingStatuses = [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "FLAGGED",
  "ARCHIVED"
] as const;

export const employmentTypes = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "TEMPORARY",
  "INTERN"
] as const;

export const moderationReasons = [
  "SPAM",
  "FRAUD",
  "POLICY",
  "QUALITY",
  "DUPLICATE",
  "OTHER"
] as const;

export const moderationFlagStatuses = ["OPEN", "RESOLVED"] as const;
export const savedSearchScopes = ["JOB_POSTINGS", "MODERATION_QUEUE"] as const;
export const savedSearchRunSources = ["MANUAL", "SCHEDULED"] as const;

export type UserRole = (typeof userRoles)[number];
export type JobPostingStatus = (typeof jobPostingStatuses)[number];
export type EmploymentType = (typeof employmentTypes)[number];
export type ModerationReason = (typeof moderationReasons)[number];
export type ModerationFlagStatus = (typeof moderationFlagStatuses)[number];
export type SavedSearchScope = (typeof savedSearchScopes)[number];
export type SavedSearchRunSource = (typeof savedSearchRunSources)[number];

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  organizationId: string | null;
};

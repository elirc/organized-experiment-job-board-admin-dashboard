/**
 * What this file does: Defines route-level permissions and maps them to roles in one reviewable place.
 * What calls it: src/lib/auth/guards.ts and tests that verify authorization behavior.
 * What it calls: Shared domain role types from src/types/domain.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * scattering hard-coded role checks across routes and components until they drift out of sync.
 */

import type { UserRole } from "@/types/domain";

export const permissions = {
  adminJobsRead: "adminJobsRead",
  adminJobsReview: "adminJobsReview",
  moderationManage: "moderationManage",
  savedSearchManage: "savedSearchManage",
  employerJobPostingWrite: "employerJobPostingWrite",
  internalJobsRun: "internalJobsRun"
} as const;

export type Permission = (typeof permissions)[keyof typeof permissions];

const permissionMatrix: Record<Permission, UserRole[]> = {
  adminJobsRead: ["PLATFORM_ADMIN", "MODERATOR", "SUPPORT_ANALYST"],
  adminJobsReview: ["PLATFORM_ADMIN", "MODERATOR"],
  moderationManage: ["PLATFORM_ADMIN", "MODERATOR"],
  savedSearchManage: ["PLATFORM_ADMIN", "MODERATOR", "SUPPORT_ANALYST"],
  employerJobPostingWrite: ["EMPLOYER"],
  internalJobsRun: ["PLATFORM_ADMIN"]
};

export function roleHasPermission(role: UserRole, permission: Permission) {
  return permissionMatrix[permission].includes(role);
}

// ⚠️ SENIOR NOTE: Authorization gaps happen when a new route bypasses this matrix and reintroduces ad hoc role checks.

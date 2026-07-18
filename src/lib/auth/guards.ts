/**
 * What this file does: Enforces authentication, authorization, and organization ownership for protected routes.
 * What calls it: Route handlers under src/app/api.
 * What it calls: src/lib/auth/session.ts, src/lib/constants/permissions.ts, and ApiError.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * checking role names in route files but forgetting ownership constraints like organizationId.
 */

import type { NextRequest } from "next/server";

import { ApiError } from "@/lib/http/api-error";
import { roleHasPermission, type Permission } from "@/lib/constants/permissions";
import { getRequestSessionUser } from "@/lib/auth/session";
import type { SessionUser } from "@/types/domain";

export function assertPermissionForUser(sessionUser: SessionUser, permission: Permission) {
  if (!roleHasPermission(sessionUser.role, permission)) {
    throw new ApiError(403, "Insufficient permissions");
  }

  return sessionUser;
}

export async function requireSessionUser(request: Pick<NextRequest, "cookies">) {
  const sessionUser = await getRequestSessionUser(request);

  if (!sessionUser) {
    throw new ApiError(401, "Authentication required");
  }

  return sessionUser;
}

export async function requirePermission(
  request: Pick<NextRequest, "cookies">,
  permission: Permission
) {
  const sessionUser = await requireSessionUser(request);
  return assertPermissionForUser(sessionUser, permission);
}

export async function requireEmployerMembership(request: Pick<NextRequest, "cookies">) {
  const sessionUser = await requirePermission(request, "employerJobPostingWrite");

  if (!sessionUser.organizationId) {
    throw new ApiError(403, "Employer account must belong to an organization");
  }

  // ⚠️ SENIOR NOTE: Organization ownership is separate from role; an EMPLOYER without an org would create orphaned records.
  return sessionUser;
}

export function requireInternalJobToken(request: Pick<NextRequest, "headers">) {
  const token = request.headers.get("x-internal-job-token");
  const expectedToken = process.env.INTERNAL_JOB_TOKEN;

  if (!expectedToken || token !== expectedToken) {
    throw new ApiError(401, "Invalid internal job token");
  }

  return true;
}

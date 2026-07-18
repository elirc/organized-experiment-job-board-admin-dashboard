/**
 * What this file does: Resolves the current session user from the request cookie.
 * What calls it: src/lib/auth/guards.ts before protected handlers execute.
 * What it calls: src/lib/auth/session-cookie.ts and src/repositories/sessionRepository.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * trusting cookie presence alone instead of loading and checking the backing session record.
 */

import type { NextRequest } from "next/server";

import { hashSessionToken } from "@/lib/auth/session-cookie";
import { sessionRepository } from "@/repositories/sessionRepository";
import type { SessionUser } from "@/types/domain";

const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME ?? "job-board-session";

export async function getRequestSessionUser(
  request: Pick<NextRequest, "cookies">
): Promise<SessionUser | null> {
  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (!rawToken) {
    return null;
  }

  const session = await sessionRepository.findActiveByTokenHash(hashSessionToken(rawToken));

  if (!session) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    organizationId: session.user.organizationId
  };
}

export { SESSION_COOKIE_NAME };

// ⚠️ SENIOR NOTE: Session lookup must enforce expiration server-side; expired cookies still arrive from the browser.

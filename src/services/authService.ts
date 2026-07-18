/**
 * What this file does: Owns session creation and sign-out behavior for cookie-backed auth.
 * What calls it: src/app/api/auth/session/route.ts.
 * What it calls: userRepository, sessionRepository, auditLogRepository, and session token helpers.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * mixing cookie-writing concerns into the repository layer instead of keeping auth orchestration here.
 */

import { addDays } from "@/services/dateService";
import { ApiError } from "@/lib/http/api-error";
import { createSessionToken, hashSessionToken } from "@/lib/auth/session-cookie";
import { userRepository } from "@/repositories/userRepository";
import { sessionRepository } from "@/repositories/sessionRepository";
import { auditLogRepository } from "@/repositories/auditLogRepository";

export const authService = {
  async signIn(email: string) {
    const user = await userRepository.findByEmail(email);

    if (!user) {
      throw new ApiError(404, "No user found for that email");
    }

    const rawToken = createSessionToken();
    const expiresAt = addDays(new Date(), 14);

    await sessionRepository.create({
      tokenHash: hashSessionToken(rawToken),
      userId: user.id,
      expiresAt
    });

    await auditLogRepository.create({
      actorId: user.id,
      action: "SESSION_CREATED",
      entityType: "session",
      entityId: user.id,
      metadata: {
        expiresAt: expiresAt.toISOString()
      }
    });

    return {
      token: rawToken,
      expiresAt,
      user
    };
  },

  async signOut(rawToken: string | undefined) {
    if (!rawToken) {
      return;
    }

    await sessionRepository.deleteByTokenHash(hashSessionToken(rawToken));
  }
};

// ⚠️ SENIOR NOTE: Session issuance is privileged business logic; it should always leave an audit trail.

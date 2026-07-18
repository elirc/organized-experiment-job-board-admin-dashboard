/**
 * What this file does: Persists and resolves login sessions by hashed token.
 * What calls it: src/services/authService.ts and src/lib/auth/session.ts.
 * What it calls: src/lib/db/prisma.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * forgetting to include the user relation needed by downstream authorization code.
 */

import { prisma } from "@/lib/db/prisma";

export const sessionRepository = {
  create(input: { tokenHash: string; userId: string; expiresAt: Date }) {
    return prisma.session.create({
      data: input
    });
  },

  findActiveByTokenHash(tokenHash: string) {
    return prisma.session.findFirst({
      where: {
        tokenHash,
        expiresAt: {
          gt: new Date()
        }
      },
      include: {
        user: true
      }
    });
  },

  deleteByTokenHash(tokenHash: string) {
    return prisma.session.deleteMany({
      where: {
        tokenHash
      }
    });
  }
};

// ⚠️ SENIOR NOTE: Expiration must be part of the query itself so stale sessions never hydrate into valid app users.

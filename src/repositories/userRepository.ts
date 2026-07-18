/**
 * What this file does: Reads user records for auth and ownership checks.
 * What calls it: src/services/authService.ts and tests.
 * What it calls: src/lib/db/prisma.ts.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * over-fetching related data on auth reads when only identity and role are needed.
 */

import { prisma } from "@/lib/db/prisma";

export const userRepository = {
  findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email }
    });
  },

  findById(id: string) {
    return prisma.user.findUnique({
      where: { id }
    });
  }
};

// ⚠️ SENIOR NOTE: Keep auth lookups minimal; widening select graphs here increases cost on every request.

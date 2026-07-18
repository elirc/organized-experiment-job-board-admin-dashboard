/**
 * What this file does: Creates and hashes session tokens for cookie-backed authentication.
 * What calls it: src/services/authService.ts and src/lib/auth/session.ts.
 * What it calls: Node's crypto module.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * storing raw session tokens in the database instead of a one-way hash.
 */

import { createHash, randomBytes } from "node:crypto";

export function createSessionToken() {
  return randomBytes(32).toString("hex");
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// ⚠️ SENIOR NOTE: Hashing the token limits the blast radius if the sessions table is ever exposed.

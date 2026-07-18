/**
 * What this file does: Wraps predictable HTTP failures in an explicit error type with status codes.
 * What calls it: Auth guards, services, and route handlers under src/app/api.
 * What it calls: Native Error only.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * throwing plain strings or generic errors, then losing control over status codes and client responses.
 */

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// ⚠️ SENIOR NOTE: API errors should stay intentional; accidental 500s can leak implementation details or hide authorization bugs.

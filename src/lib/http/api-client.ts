/**
 * What this file does: Wraps browser-side fetch calls with a shared JSON/error contract.
 * What calls it: React Query hooks under src/hooks.
 * What it calls: window.fetch.
 * One thing a junior engineer would likely get wrong when writing something similar:
 * duplicating JSON parsing and error handling in every hook until failures become inconsistent.
 */

export async function apiFetch<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error ?? "Request failed");
  }

  return payload as T;
}

// ⚠️ SENIOR NOTE: Shared client fetch behavior makes it far easier to evolve auth and error shapes without rewriting every hook.

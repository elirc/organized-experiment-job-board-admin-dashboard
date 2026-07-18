"use client";

import { useState } from "react";

import { useSavedSearches } from "@/hooks/useSavedSearches";

export function SavedSearchesPanel() {
  const [name, setName] = useState("Flagged jobs in review");
  const [scope, setScope] = useState<"JOB_POSTINGS" | "MODERATION_QUEUE">("MODERATION_QUEUE");
  const [query, setQuery] = useState("");
  const { savedSearchesQuery, createSavedSearch, deleteSavedSearch, runSavedSearch } =
    useSavedSearches();

  return (
    <section className="space-y-6 rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] p-6">
      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="rounded-[1.5rem] border border-[var(--line)] bg-white/80 p-5">
          <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">Create Saved Search</p>
          <div className="mt-4 space-y-3">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="w-full rounded-2xl border border-[var(--line)] px-4 py-3 text-sm"
              placeholder="Name"
            />
            <select
              value={scope}
              onChange={(event) => setScope(event.target.value as "JOB_POSTINGS" | "MODERATION_QUEUE")}
              className="w-full rounded-2xl border border-[var(--line)] px-4 py-3 text-sm"
            >
              <option value="JOB_POSTINGS">Job postings</option>
              <option value="MODERATION_QUEUE">Moderation queue</option>
            </select>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="w-full rounded-2xl border border-[var(--line)] px-4 py-3 text-sm"
              placeholder="Optional text query"
            />
            <button
              type="button"
              onClick={() =>
                void createSavedSearch({
                  name,
                  scope,
                  filters: {
                    query,
                    hasOpenFlags: scope === "MODERATION_QUEUE"
                  }
                })
              }
              className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-white"
            >
              Save search
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {savedSearchesQuery.data?.savedSearches.map((search) => (
            <article
              key={search.id}
              className="rounded-[1.5rem] border border-[var(--line)] bg-white/85 p-5"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-[var(--accent)]">{search.scope}</p>
                  <h3 className="text-xl font-semibold">{search.name}</h3>
                  <p className="text-sm text-[var(--muted)]">
                    Last run: {search.lastRunAt ? new Date(search.lastRunAt).toLocaleString() : "Never"}
                  </p>
                  <p className="text-sm text-[var(--muted)]">
                    Last match count: {search.lastMatchCount ?? 0}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void runSavedSearch(search.id)}
                    className="rounded-full bg-[var(--accent)] px-3 py-2 text-xs text-white"
                  >
                    Run now
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteSavedSearch(search.id)}
                    className="rounded-full border border-[var(--danger)] px-3 py-2 text-xs text-[var(--danger)]"
                  >
                    Delete
                  </button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {search.runs.map((run) => (
                  <span
                    key={run.id}
                    className="rounded-full border border-[var(--line)] px-3 py-2 text-xs text-[var(--muted)]"
                  >
                    {run.source} · {run.matchCount} matches
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

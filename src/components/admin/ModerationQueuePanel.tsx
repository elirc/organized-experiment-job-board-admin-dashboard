"use client";

import { useAdminJobPostings } from "@/hooks/useAdminJobPostings";
import { useSession } from "@/hooks/useSession";

export function ModerationQueuePanel() {
  const { data: session } = useSession();
  const { moderationQueueQuery, resolveFlag } = useAdminJobPostings();
  const canManage =
    session?.user?.role === "PLATFORM_ADMIN" || session?.user?.role === "MODERATOR";

  return (
    <section className="space-y-6 rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] p-6">
      <div>
        <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">Moderation Queue</p>
        <h2 className="text-2xl font-semibold">Triage policy, spam, and quality flags.</h2>
      </div>

      <div className="grid gap-4">
        {moderationQueueQuery.data?.moderationQueue.map((flag) => (
          <article
            key={flag.id}
            className="rounded-[1.5rem] border border-[var(--line)] bg-white/85 p-5"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:justify-between">
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.25em] text-[var(--warning)]">{flag.reason}</p>
                <h3 className="text-xl font-semibold">{flag.jobPosting.title}</h3>
                <p className="text-[var(--muted)]">{flag.note}</p>
                <p className="text-sm text-[var(--muted)]">
                  {flag.jobPosting.organization.name} · {flag.jobPosting.submittedBy.email}
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="rounded-full bg-[#fff5e6] px-3 py-2 text-xs">{flag.jobPosting.status}</span>
                {canManage ? (
                  <button
                    type="button"
                    onClick={() => {
                      const resolutionNote = window.prompt("Resolution note");
                      if (resolutionNote) {
                        void resolveFlag({
                          jobPostingId: flag.jobPostingId,
                          flagId: flag.id,
                          resolutionNote
                        });
                      }
                    }}
                    className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs text-white"
                  >
                    Resolve flag
                  </button>
                ) : (
                  <span className="text-sm text-[var(--muted)]">Read-only</span>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

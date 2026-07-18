"use client";

import { useState } from "react";

import { useAdminJobPostings } from "@/hooks/useAdminJobPostings";
import { useSession } from "@/hooks/useSession";

export function AdminJobPostingsPanel() {
  const [query, setQuery] = useState("");
  const [statuses, setStatuses] = useState("SUBMITTED,FLAGGED");
  const { data: session } = useSession();
  const { jobsQuery, approveJobPosting, rejectJobPosting, flagJobPosting } = useAdminJobPostings({
    query,
    statuses
  });

  const canReview =
    session?.user?.role === "PLATFORM_ADMIN" || session?.user?.role === "MODERATOR";

  return (
    <section className="space-y-6 rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">Posting Approval</p>
          <h2 className="text-2xl font-semibold">Review newly submitted and flagged jobs.</h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search title, description, or location"
            className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm"
          />
          <input
            value={statuses}
            onChange={(event) => setStatuses(event.target.value)}
            placeholder="SUBMITTED,FLAGGED"
            className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {jobsQuery.data?.summary.map((item) => (
          <div key={item.status} className="rounded-[1.5rem] border border-[var(--line)] bg-white/80 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">{item.status}</p>
            <p className="mt-2 text-3xl font-semibold">{item._count._all}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-[1.5rem] border border-[var(--line)]">
        <table className="min-w-full border-collapse text-left text-sm">
          <thead className="bg-[#f7f1e5] text-[var(--muted)]">
            <tr>
              <th className="px-4 py-3">Posting</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Flags</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white/90">
            {jobsQuery.data?.jobPostings.map((job) => (
              <tr key={job.id} className="border-t border-[var(--line)] align-top">
                <td className="px-4 py-4">
                  <p className="font-semibold">{job.title}</p>
                  <p className="text-[var(--muted)]">{job.location}</p>
                </td>
                <td className="px-4 py-4">
                  <p>{job.organization.name}</p>
                  <p className="text-[var(--muted)]">{job.submittedBy.email}</p>
                </td>
                <td className="px-4 py-4">{job.status}</td>
                <td className="px-4 py-4">
                  {job.moderationFlags.length ? (
                    <div className="space-y-2">
                      {job.moderationFlags.map((flag) => (
                        <div key={flag.id} className="rounded-xl bg-[#fff5e6] px-3 py-2">
                          <p className="font-medium">{flag.reason}</p>
                          <p className="text-[var(--muted)]">{flag.note}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[var(--muted)]">No open flags</span>
                  )}
                </td>
                <td className="px-4 py-4">
                  {canReview ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void approveJobPosting(job.id)}
                        className="rounded-full bg-[var(--accent)] px-3 py-2 text-xs text-white"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const rejectionReason = window.prompt("Rejection reason");
                          if (rejectionReason) {
                            void rejectJobPosting({ jobPostingId: job.id, rejectionReason });
                          }
                        }}
                        className="rounded-full border border-[var(--danger)] px-3 py-2 text-xs text-[var(--danger)]"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const reason = window.prompt("Flag reason: SPAM, FRAUD, POLICY, QUALITY, DUPLICATE, OTHER");
                          const note = window.prompt("Moderator note");
                          if (reason && note) {
                            void flagJobPosting({
                              jobPostingId: job.id,
                              reason,
                              note
                            });
                          }
                        }}
                        className="rounded-full border border-[var(--line)] px-3 py-2 text-xs"
                      >
                        Flag
                      </button>
                    </div>
                  ) : (
                    <span className="text-[var(--muted)]">Read-only</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

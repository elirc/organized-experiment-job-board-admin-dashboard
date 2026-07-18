import Link from "next/link";

import { SessionPanel } from "@/components/admin/SessionPanel";
import { EmployerSubmissionPanel } from "@/components/admin/EmployerSubmissionPanel";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-8 px-6 py-10 lg:px-10">
      <section className="rounded-[2rem] border border-[var(--line)] bg-[var(--panel-strong)]/95 p-8 shadow-[0_20px_80px_rgba(91,72,38,0.12)]">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-4">
            <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">
              Production-Style Learning Project
            </p>
            <h1 className="text-5xl font-semibold leading-tight">
              Review incoming jobs, moderate risky postings, and persist operational searches.
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-[var(--muted)]">
              This project models a single-platform job board where employers submit postings
              and internal staff review them through explicit service, repository, validation,
              and RBAC boundaries.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/admin/job-postings"
                className="rounded-full bg-[var(--accent)] px-5 py-3 text-sm text-white"
              >
                Open admin queue
              </Link>
            </div>
          </div>
          <div className="rounded-[1.75rem] border border-[var(--line)] bg-[#faf4ea] p-6">
            <p className="text-xs uppercase tracking-[0.3em] text-[var(--warning)]">Core flows</p>
            <ul className="mt-4 space-y-3 text-sm leading-7 text-[var(--muted)]">
              <li>Employer submits a posting through `/api/employer/job-postings`.</li>
              <li>Admin queue reads through `/api/admin/job-postings` with explicit filters.</li>
              <li>Moderators flag or resolve risky postings through nested moderation routes.</li>
              <li>Saved searches persist typed JSON filters and can run manually or on a schedule.</li>
            </ul>
          </div>
        </div>
      </section>
      <SessionPanel />
      <EmployerSubmissionPanel />
    </main>
  );
}

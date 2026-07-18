"use client";

import { useState } from "react";
import Link from "next/link";

import { useSession } from "@/hooks/useSession";

const demoAccounts = [
  "admin@jobboard.local",
  "moderator@jobboard.local",
  "support@jobboard.local",
  "employer@acme.local"
];

export function SessionPanel() {
  const [email, setEmail] = useState(demoAccounts[0]);
  const { data, isLoading, signIn, signOut, signingIn, signingOut } = useSession();

  return (
    <section className="grid gap-6 rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] p-6 md:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-4">
        <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">Access</p>
        <h2 className="text-2xl font-semibold">Use the seeded roles to walk the workflow.</h2>
        <p className="text-[var(--muted)]">
          Employers can submit postings. Moderators and platform admins can approve, reject,
          and resolve flags. Support analysts can read queues and manage saved searches.
        </p>
        <div className="flex flex-wrap gap-2">
          {demoAccounts.map((account) => (
            <button
              key={account}
              type="button"
              onClick={() => setEmail(account)}
              className={`rounded-full border px-3 py-2 text-sm transition ${
                email === account
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--line)]"
              }`}
            >
              {account}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-[1.5rem] border border-[var(--line)] bg-white/70 p-5">
        {isLoading ? (
          <p className="text-sm text-[var(--muted)]">Loading session...</p>
        ) : data?.user ? (
          <div className="space-y-4">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-[var(--accent)]">Signed in</p>
              <h3 className="text-xl font-semibold">{data.user.name}</h3>
              <p className="text-sm text-[var(--muted)]">{data.user.email}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">Role: {data.user.role}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/admin/job-postings"
                className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-white"
              >
                Open dashboard
              </Link>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void signOut()}
                className="rounded-full border border-[var(--line)] px-4 py-2 text-sm"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <label className="block text-sm text-[var(--muted)]">
              Demo email
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm"
              />
            </label>
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signIn(email)}
              className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-white"
            >
              Sign in with seeded user
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

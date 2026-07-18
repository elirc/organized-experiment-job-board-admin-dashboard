"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/api-client";
import { useSession } from "@/hooks/useSession";

export function EmployerSubmissionPanel() {
  const { data } = useSession();
  const [title, setTitle] = useState("Staff Data Platform Engineer");
  const [description, setDescription] = useState(
    "Design operational APIs, review dashboards, and backend workflows that keep recruiter tools reliable."
  );
  const [location, setLocation] = useState("Hybrid - Seattle, WA");

  const submitMutation = useMutation({
    mutationFn: () =>
      apiFetch("/api/employer/job-postings", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          location,
          employmentType: "FULL_TIME",
          salaryMin: 145000,
          salaryMax: 175000
        })
      })
  });

  if (data?.user?.role !== "EMPLOYER") {
    return null;
  }

  return (
    <section className="rounded-[2rem] border border-[var(--line)] bg-[var(--panel)] p-6">
      <div className="mb-4">
        <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">Employer Flow</p>
        <h2 className="text-2xl font-semibold">Submit a posting into the admin approval queue.</h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm"
          placeholder="Job title"
        />
        <input
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm"
          placeholder="Location"
        />
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="min-h-32 rounded-2xl border border-[var(--line)] bg-white px-4 py-3 text-sm md:col-span-2"
        />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => void submitMutation.mutateAsync()}
          className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-white"
        >
          Submit posting
        </button>
        {submitMutation.isSuccess ? (
          <p className="text-sm text-[var(--accent)]">Posting submitted to the review queue.</p>
        ) : null}
        {submitMutation.error ? (
          <p className="text-sm text-[var(--danger)]">
            {(submitMutation.error as Error).message}
          </p>
        ) : null}
      </div>
    </section>
  );
}

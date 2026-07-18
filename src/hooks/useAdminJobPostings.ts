"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/api-client";
import type { JobPostingListResponse, ModerationQueueResponse } from "@/types/api";

type Filters = {
  query?: string;
  statuses?: string;
  hasOpenFlags?: boolean;
};

function buildQueryString(filters: Filters) {
  const params = new URLSearchParams();

  if (filters.query) {
    params.set("query", filters.query);
  }

  if (filters.statuses) {
    params.set("statuses", filters.statuses);
  }

  if (filters.hasOpenFlags !== undefined) {
    params.set("hasOpenFlags", String(filters.hasOpenFlags));
  }

  const queryString = params.toString();
  return queryString ? `?${queryString}` : "";
}

export function useAdminJobPostings(filters: Filters = {}) {
  const queryClient = useQueryClient();
  const queryKey = ["job-postings", filters];

  const jobsQuery = useQuery({
    queryKey,
    queryFn: () =>
      apiFetch<JobPostingListResponse>(`/api/admin/job-postings${buildQueryString(filters)}`)
  });

  const moderationQueueQuery = useQuery({
    queryKey: ["moderation-queue"],
    queryFn: () => apiFetch<ModerationQueueResponse>("/api/admin/moderation-queue")
  });

  const refreshAdminData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["job-postings"] }),
      queryClient.invalidateQueries({ queryKey: ["moderation-queue"] }),
      queryClient.invalidateQueries({ queryKey: ["saved-searches"] })
    ]);
  };

  const approveMutation = useMutation({
    mutationFn: (jobPostingId: string) =>
      apiFetch(`/api/admin/job-postings/${jobPostingId}/approve`, {
        method: "POST",
        body: JSON.stringify({})
      }),
    onSuccess: refreshAdminData
  });

  const rejectMutation = useMutation({
    mutationFn: (input: { jobPostingId: string; rejectionReason: string }) =>
      apiFetch(`/api/admin/job-postings/${input.jobPostingId}/reject`, {
        method: "POST",
        body: JSON.stringify({ rejectionReason: input.rejectionReason })
      }),
    onSuccess: refreshAdminData
  });

  const flagMutation = useMutation({
    mutationFn: (input: { jobPostingId: string; reason: string; note: string }) =>
      apiFetch(`/api/admin/job-postings/${input.jobPostingId}/moderation-flags`, {
        method: "POST",
        body: JSON.stringify({ reason: input.reason, note: input.note })
      }),
    onSuccess: refreshAdminData
  });

  const resolveFlagMutation = useMutation({
    mutationFn: (input: { jobPostingId: string; flagId: string; resolutionNote: string }) =>
      apiFetch(
        `/api/admin/job-postings/${input.jobPostingId}/moderation-flags/${input.flagId}/resolve`,
        {
          method: "POST",
          body: JSON.stringify({ resolutionNote: input.resolutionNote })
        }
      ),
    onSuccess: refreshAdminData
  });

  return {
    jobsQuery,
    moderationQueueQuery,
    approveJobPosting: approveMutation.mutateAsync,
    rejectJobPosting: rejectMutation.mutateAsync,
    flagJobPosting: flagMutation.mutateAsync,
    resolveFlag: resolveFlagMutation.mutateAsync
  };
}

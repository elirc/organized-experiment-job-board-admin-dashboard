"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/api-client";
import type { SavedSearchListResponse } from "@/types/api";

export function useSavedSearches() {
  const queryClient = useQueryClient();

  const savedSearchesQuery = useQuery({
    queryKey: ["saved-searches"],
    queryFn: () => apiFetch<SavedSearchListResponse>("/api/admin/saved-searches")
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["saved-searches"] });

  const createMutation = useMutation({
    mutationFn: (payload: {
      name: string;
      scope: "JOB_POSTINGS" | "MODERATION_QUEUE";
      filters: Record<string, unknown>;
    }) =>
      apiFetch("/api/admin/saved-searches", {
        method: "POST",
        body: JSON.stringify(payload)
      }),
    onSuccess: refresh
  });

  const deleteMutation = useMutation({
    mutationFn: (savedSearchId: string) =>
      apiFetch(`/api/admin/saved-searches/${savedSearchId}`, {
        method: "DELETE"
      }),
    onSuccess: refresh
  });

  const runMutation = useMutation({
    mutationFn: (savedSearchId: string) =>
      apiFetch(`/api/admin/saved-searches/${savedSearchId}/run`, {
        method: "POST",
        body: JSON.stringify({ source: "MANUAL" })
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["saved-searches"] }),
        queryClient.invalidateQueries({ queryKey: ["job-postings"] })
      ]);
    }
  });

  return {
    savedSearchesQuery,
    createSavedSearch: createMutation.mutateAsync,
    deleteSavedSearch: deleteMutation.mutateAsync,
    runSavedSearch: runMutation.mutateAsync
  };
}

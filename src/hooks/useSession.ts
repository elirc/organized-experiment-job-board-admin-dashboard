"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/api-client";
import type { SessionResponse } from "@/types/api";

const sessionKey = ["session"];

export function useSession() {
  const queryClient = useQueryClient();

  const sessionQuery = useQuery({
    queryKey: sessionKey,
    queryFn: () => apiFetch<SessionResponse>("/api/auth/session")
  });

  const signInMutation = useMutation({
    mutationFn: (email: string) =>
      apiFetch<SessionResponse>("/api/auth/session", {
        method: "POST",
        body: JSON.stringify({ email })
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: sessionKey });
    }
  });

  const signOutMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ success: true }>("/api/auth/session", {
        method: "DELETE"
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: sessionKey });
    }
  });

  return {
    ...sessionQuery,
    signIn: signInMutation.mutateAsync,
    signingIn: signInMutation.isPending,
    signOut: signOutMutation.mutateAsync,
    signingOut: signOutMutation.isPending
  };
}

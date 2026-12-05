import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, type MeResponse } from "@/lib/api";

export const meQueryKey = ["me"] as const;

/** Current PayPact account (profile + payout summary) for the signed-in user. */
export function useAuth() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: meQueryKey,
    queryFn: async () => {
      try {
        return await api<MeResponse>("/api/auth/me");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    retry: false,
  });
  return {
    me: query.data ?? null,
    loading: query.isLoading,
    error: query.isError ? (query.error instanceof Error ? query.error.message : "Could not check your session.") : null,
    refresh: async () => {
      await queryClient.invalidateQueries({ queryKey: meQueryKey });
    },
  };
}

import { QueryClient } from "@tanstack/react-query";

/** Retry only failures that might succeed next time (network / server errors), never 4xx. */
function shouldRetry(failureCount: number, error: unknown) {
  const status = (error as { status?: number } | null)?.status;
  if (typeof status === "number" && status >= 400 && status < 500) return false;
  return failureCount < 2;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      retry: shouldRetry,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

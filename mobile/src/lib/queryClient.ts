import { AppError } from "@/lib/errors"
import { QueryClient } from "@tanstack/react-query"

function shouldRetry(failureCount: number, error: unknown): boolean {
	if (error instanceof AppError && error.status >= 400 && error.status < 500) {
		return false
	}

	return failureCount < 1
}

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: 15_000,
			retry: shouldRetry,
			refetchOnReconnect: true
		},
		mutations: {
			retry: false
		}
	}
})

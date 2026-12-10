import {
	API_CONFIGURATION_ERROR,
	API_URL,
	IS_API_CONFIGURED
} from "@/lib/config"
import { AppError } from "@/lib/errors"
import type { AuthResponse } from "@/types/auth"
import { create, isAxiosError } from "axios"
import { tokenStorage } from "./tokenStorage"

const refreshClient = create({
	baseURL: API_URL,
	headers: {
		"Content-Type": "application/json"
	},
	timeout: 15000
})

let refreshPromise: Promise<AuthResponse> | null = null

async function requestRefresh(): Promise<AuthResponse> {
	if (!IS_API_CONFIGURED) {
		throw new AppError(API_CONFIGURATION_ERROR)
	}

	const refreshToken = await tokenStorage.getRefreshToken()

	if (!refreshToken) {
		throw new AppError("Your session has expired. Please sign in again.", 401)
	}

	try {
		const response = await refreshClient.post<AuthResponse>(
			"/api/auth/refresh",
			{ refreshToken }
		)

		await tokenStorage.setAccessToken(response.data.accessToken)
		await tokenStorage.setRefreshToken(response.data.refreshToken)

		return response.data
	} catch (error) {
		if (isAxiosError(error)) {
			throw new AppError(
				"Your session has expired. Please sign in again.",
				error.response?.status ?? 401
			)
		}

		throw error
	}
}

/**
 * Refreshes the token pair. Concurrent callers share one in-flight request so
 * the rotating refresh token is only used once.
 */
export function refreshTokens(): Promise<AuthResponse> {
	if (!refreshPromise) {
		refreshPromise = requestRefresh().finally(() => {
			refreshPromise = null
		})
	}

	return refreshPromise
}

import { DEMO } from "@/lib/demo"
import { demoAdapter } from "./demoApi"
import {
	API_CONFIGURATION_ERROR,
	API_URL,
	IS_API_CONFIGURED
} from "@/lib/config"
import { AppError, toAppError } from "@/lib/errors"
import { sessionEvents } from "@/lib/sessionEvents"
import { refreshTokens } from "@/services/authApi"
import { tokenStorage } from "@/services/tokenStorage"
import { create, isAxiosError, type InternalAxiosRequestConfig } from "axios"

const AUTH_ENDPOINTS = [
	"/api/auth/login",
	"/api/auth/register",
	"/api/auth/refresh"
]

type RetriableRequestConfig = InternalAxiosRequestConfig & {
	_retry?: boolean
}

const api = create({
	baseURL: API_URL,
	headers: {
		"Content-Type": "application/json"
	},
	timeout: 20000
})

function isAuthEndpoint(url: string | undefined): boolean {
	return AUTH_ENDPOINTS.some((endpoint) => url?.includes(endpoint))
}

api.interceptors.request.use(async (config) => {
	if (DEMO) {
		config.adapter = demoAdapter
		return config
	}

	if (!IS_API_CONFIGURED) {
		return Promise.reject(new AppError(API_CONFIGURATION_ERROR))
	}

	if (isAuthEndpoint(config.url)) {
		return config
	}

	const token = await tokenStorage.getAccessToken()
	if (token) {
		config.headers.Authorization = `Bearer ${token}`
	}

	return config
})

api.interceptors.response.use(
	(response) => response,
	async (error: unknown) => {
		if (!isAxiosError(error)) {
			return Promise.reject(toAppError(error))
		}

		const config = error.config as RetriableRequestConfig | undefined
		const shouldRefresh =
			error.response?.status === 401 &&
			config !== undefined &&
			!config._retry &&
			!isAuthEndpoint(config.url)

		if (!shouldRefresh) {
			return Promise.reject(toAppError(error))
		}

		config._retry = true

		try {
			const tokens = await refreshTokens()
			config.headers.Authorization = `Bearer ${tokens.accessToken}`
			return api.request(config)
		} catch (refreshError) {
			await tokenStorage.clear()
			sessionEvents.emitExpired()

			return Promise.reject(
				refreshError instanceof AppError
					? refreshError
					: toAppError(refreshError)
			)
		}
	}
)

export default api

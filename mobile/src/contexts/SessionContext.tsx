import api from "@/lib/api"
import { toAppError } from "@/lib/errors"
import { queryClient } from "@/lib/queryClient"
import type { DriverProfile } from "@/types/driver"
import type { User } from "@/types/user"
import { createContext, useCallback, useContext, useEffect, useState } from "react"
import { sessionEvents } from "@/lib/sessionEvents"
import { refreshTokens } from "@/services/authApi"
import { tokenStorage } from "@/services/tokenStorage"

interface SessionContextValue {
	isAuthenticated: boolean
	isLoading: boolean
	user: User | null
	driverProfile: DriverProfile | null
	isDriver: boolean
	signIn: (accessToken: string, refreshToken: string) => Promise<void>
	signOut: () => Promise<void>
	refreshProfile: () => Promise<User>
}

const SessionContext = createContext<SessionContextValue | null>(null)

async function fetchDriverProfile(): Promise<DriverProfile | null> {
	try {
		const response = await api.get<DriverProfile>("/api/drivers/me")
		return response.data
	} catch (error) {
		if (toAppError(error).status === 404) {
			return null
		}
		throw error
	}
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
	const [user, setUser] = useState<User | null>(null)
	const [driverProfile, setDriverProfile] = useState<DriverProfile | null>(null)
	const [isLoading, setIsLoading] = useState(true)

	const loadProfile = useCallback(async () => {
		const [userResponse, driver] = await Promise.all([
			api.get<User>("/api/users/me"),
			fetchDriverProfile()
		])

		setUser(userResponse.data)
		setDriverProfile(driver)

		return userResponse.data
	}, [])

	const clearSession = useCallback(async () => {
		await tokenStorage.clear()
		queryClient.clear()
		setUser(null)
		setDriverProfile(null)
	}, [])

	useEffect(() => {
		let active = true

		async function restoreSession() {
			try {
				const refreshToken = await tokenStorage.getRefreshToken()
				if (!refreshToken) {
					return
				}

				await refreshTokens()
				await loadProfile()
			} catch {
				await clearSession()
			} finally {
				if (active) {
					setIsLoading(false)
				}
			}
		}

		restoreSession()

		return () => {
			active = false
		}
	}, [clearSession, loadProfile])

	useEffect(() => {
		return sessionEvents.onExpired(() => {
			queryClient.clear()
			setUser(null)
			setDriverProfile(null)
		})
	}, [])

	async function signIn(accessToken: string, refreshToken: string) {
		await tokenStorage.setAccessToken(accessToken)
		await tokenStorage.setRefreshToken(refreshToken)

		try {
			await loadProfile()
		} catch (error) {
			await clearSession()
			throw error
		}
	}

	async function signOut() {
		try {
			await api.post("/api/auth/logout")
		} catch {
			// Local sign-out must still succeed when the session is already invalid.
		} finally {
			await clearSession()
		}
	}

	async function refreshProfile() {
		return loadProfile()
	}

	return (
		<SessionContext.Provider
			value={{
				isAuthenticated: user !== null,
				isLoading,
				user,
				driverProfile,
				isDriver: driverProfile !== null,
				signIn,
				signOut,
				refreshProfile
			}}
		>
			{children}
		</SessionContext.Provider>
	)
}

export function useSession() {
	const context = useContext(SessionContext)

	if (!context) {
		throw new Error("useSession must be used inside SessionProvider")
	}

	return context
}

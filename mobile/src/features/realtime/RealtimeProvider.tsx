import { DEMO } from "@/lib/demo"
import { useSession } from "@/contexts/SessionContext"
import { WS_URL } from "@/lib/config"
import { AppError } from "@/lib/errors"
import { queryClient } from "@/lib/queryClient"
import { sessionEvents } from "@/lib/sessionEvents"
import { refreshTokens } from "@/services/authApi"
import { tokenStorage } from "@/services/tokenStorage"
import { Client } from "@stomp/stompjs"
import { createContext, useContext, useEffect, useMemo, useState } from "react"

export type RealtimeStatus =
	| "idle"
	| "connecting"
	| "connected"
	| "disconnected"
	| "error"

interface RealtimeContextValue {
	client: Client | null
	connected: boolean
	status: RealtimeStatus
	lastError: string | null
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null)

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
	const { isAuthenticated } = useSession()
	const [connected, setConnected] = useState(false)
	const [lastError, setLastError] = useState<string | null>(null)

	const client = useMemo(() => {
		if (DEMO || !isAuthenticated) {
			return null
		}

		return new Client({
			brokerURL: WS_URL,
			reconnectDelay: 5000,
			connectionTimeout: 10000,
			heartbeatIncoming: 10000,
			heartbeatOutgoing: 10000,
			debug: () => {},
			beforeConnect: async (stompClient) => {
				let token = await tokenStorage.getAccessToken()

				try {
					const tokens = await refreshTokens()
					token = tokens.accessToken
				} catch (error) {
					if (!token || (error instanceof AppError && error.status === 401)) {
						sessionEvents.emitExpired()
						throw error
					}
				}

				if (!token) {
					throw new Error("No access token available for WebSocket connection")
				}

				stompClient.connectHeaders = {
					Authorization: `Bearer ${token}`
				}
			},
			onConnect: () => {
				setConnected(true)
				setLastError(null)
			},
			onDisconnect: () => {
				setConnected(false)
			},
			onWebSocketClose: () => {
				setConnected(false)
			},
			onStompError: (frame) => {
				setConnected(false)
				setLastError(frame.headers.message ?? "WebSocket error")
			},
			onWebSocketError: () => {
				setConnected(false)
			}
		})
	}, [isAuthenticated])

	useEffect(() => {
		if (!client) {
			return
		}

		client.activate()

		return () => {
			client.deactivate()
		}
	}, [client])

	useEffect(() => {
		if (!client || !connected) {
			return
		}

		const subscription = client.subscribe("/user/queue/trips", (message) => {
			try {
				const event = JSON.parse(message.body) as { status?: string }
				queryClient.invalidateQueries({ queryKey: ["trips"] })

				if (event.status === "COMPLETED") {
					queryClient.invalidateQueries({ queryKey: ["payments"] })
				}
			} catch {
				// Ignore malformed notifications; the next refresh will recover state.
			}
		})

		return () => subscription.unsubscribe()
	}, [client, connected])

	const status: RealtimeStatus = !client
		? "idle"
		: connected
			? "connected"
			: lastError
				? "error"
				: "connecting"

	return (
		<RealtimeContext.Provider
			value={{
				client,
				connected: Boolean(client) && connected,
				status,
				lastError
			}}
		>
			{children}
		</RealtimeContext.Provider>
	)
}

export function useRealtime() {
	const context = useContext(RealtimeContext)

	if (!context) {
		throw new Error("useRealtime must be used inside RealtimeProvider")
	}

	return context
}

import { pingDriverLocation } from "@/features/location/api"
import * as Location from "expo-location"
import { useEffect, useRef, useState } from "react"
import { AppState } from "react-native"

const PING_INTERVAL_MS = 8000

export function useDriverLocationPinger({
	enabled,
	driverId,
	activeTripId
}: {
	enabled: boolean
	driverId: string | undefined
	activeTripId: string | null
}) {
	const [error, setError] = useState<string | null>(null)
	const activeTripRef = useRef(activeTripId)

	useEffect(() => {
		activeTripRef.current = activeTripId
	}, [activeTripId])

	useEffect(() => {
		if (!enabled || !driverId) {
			return
		}

		let cancelled = false

		async function sendPing() {
			if (AppState.currentState !== "active") {
				return
			}

			try {
				const permission = await Location.getForegroundPermissionsAsync()

				if (permission.status !== Location.PermissionStatus.GRANTED) {
					if (!cancelled) {
						setError("Location permission is required to share your position.")
					}
					return
				}

				const position = await Location.getCurrentPositionAsync({
					accuracy: Location.Accuracy.Balanced
				})

				if (cancelled) {
					return
				}

				await pingDriverLocation({
					driverId: driverId as string,
					latitude: position.coords.latitude,
					longitude: position.coords.longitude,
					activeTripId: activeTripRef.current
				})
				setError(null)
			} catch (pingError) {
				if (!cancelled) {
					setError(
						pingError instanceof Error
							? pingError.message
							: "Unable to update your location."
					)
				}
			}
		}

		void sendPing()
		const timer = setInterval(() => {
			void sendPing()
		}, PING_INTERVAL_MS)

		return () => {
			cancelled = true
			clearInterval(timer)
		}
	}, [enabled, driverId])

	return { error }
}

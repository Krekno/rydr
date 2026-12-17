import { pingDriverLocation } from "@/features/location/api"
import {
	getDevicePosition,
	requestLocationPermission
} from "@/features/location/deviceLocation"
import { LocationProfile } from "expo-location/next"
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
				if (!(await requestLocationPermission())) {
					if (!cancelled) {
						setError("Location permission is required to share your position.")
					}
					return
				}

				const position = await getDevicePosition(
					LocationProfile.AUTOMOTIVE_NAVIGATION
				)

				if (cancelled) {
					return
				}

				if (!position) {
					setError("Unable to read your location.")
					return
				}

				await pingDriverLocation({
					driverId: driverId as string,
					latitude: position.latitude,
					longitude: position.longitude,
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

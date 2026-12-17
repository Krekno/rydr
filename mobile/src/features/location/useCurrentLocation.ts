import * as Location from "expo-location"
import { useCallback, useState } from "react"

import type { CurrentLocation, LocationStatus } from "./useCurrentLocation.types"

export type { CurrentLocation, LocationStatus } from "./useCurrentLocation.types"

const LOCATION_TIMEOUT_MS = 6000

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timer = setTimeout(() => {
			reject(
				new Error(
					"Could not get a location fix. Check that location services are enabled and try again."
				)
			)
		}, timeoutMs)

		promise.then(
			(value) => {
				clearTimeout(timer)
				resolve(value)
			},
			(error) => {
				clearTimeout(timer)
				reject(error)
			}
		)
	})
}

async function getPositionWithFallback(): Promise<Location.LocationObject> {
	const lastKnown = await Location.getLastKnownPositionAsync({
		maxAge: 24 * 60 * 60_000,
		requiredAccuracy: 5000
	}).catch(() => null)

	try {
		return await withTimeout(
			Location.getCurrentPositionAsync({
				accuracy: Location.Accuracy.Balanced
			}),
			LOCATION_TIMEOUT_MS
		)
	} catch (error) {
		if (lastKnown) {
			return lastKnown
		}
		throw error
	}
}

export function useCurrentLocation() {
	const [status, setStatus] = useState<LocationStatus>("idle")
	const [location, setLocation] = useState<CurrentLocation | null>(null)
	const [error, setError] = useState<string | null>(null)

	const requestLocation = useCallback(async () => {
		setStatus("loading")
		setError(null)

		try {
			const servicesEnabled = await Location.hasServicesEnabledAsync()
			if (!servicesEnabled) {
				setStatus("error")
				setError("Location services are turned off. Enable location and try again.")
				return null
			}

			const permission = await Location.requestForegroundPermissionsAsync()

			if (permission.status !== Location.PermissionStatus.GRANTED) {
				setStatus("denied")
				setError("Location permission is required to use your current position.")
				return null
			}

			const position = await getPositionWithFallback()

			const current: CurrentLocation = {
				latitude: position.coords.latitude,
				longitude: position.coords.longitude,
				accuracy: position.coords.accuracy ?? null
			}

			setLocation(current)
			setStatus("ready")
			return current
		} catch (locationError) {
			setStatus("error")
			setError(
				locationError instanceof Error
					? locationError.message
					: "Unable to read your current location."
			)
			return null
		}
	}, [])

	return { status, location, error, requestLocation }
}

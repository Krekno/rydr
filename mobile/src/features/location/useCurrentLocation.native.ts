import { LocationProfile } from "expo-location/next"
import { useCallback, useState } from "react"

import {
	getDevicePosition,
	hasLocationServicesEnabled,
	requestLocationPermission
} from "./deviceLocation"
import type { CurrentLocation, LocationStatus } from "./useCurrentLocation.types"

const REQUEST_TIMEOUT_MS = 10_000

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

export function useCurrentLocation() {
	const [status, setStatus] = useState<LocationStatus>("idle")
	const [location, setLocation] = useState<CurrentLocation | null>(null)
	const [error, setError] = useState<string | null>(null)

	const requestLocation = useCallback(async () => {
		setStatus("loading")
		setError(null)

		try {
			if (!hasLocationServicesEnabled()) {
				setStatus("error")
				setError("Location services are turned off. Enable location and try again.")
				return null
			}

			if (!(await requestLocationPermission())) {
				setStatus("denied")
				setError("Location permission is required to use your current position.")
				return null
			}

			const current = await withTimeout(
				getDevicePosition(LocationProfile.AUTOMOTIVE_NAVIGATION),
				REQUEST_TIMEOUT_MS
			)

			if (!current) {
				setStatus("error")
				setError(
					"Current location is unavailable. Move to an open area or search for your address."
				)
				return null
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

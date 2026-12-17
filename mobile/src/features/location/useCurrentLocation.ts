import { useCallback, useState } from "react"

import {
	getDevicePosition,
	hasLocationServicesEnabled,
	requestLocationPermission
} from "./deviceLocation"
import type { CurrentLocation, LocationStatus } from "./useCurrentLocation.types"

export type { CurrentLocation, LocationStatus } from "./useCurrentLocation.types"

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
				setError("Location services are unavailable in this browser.")
				return null
			}

			if (!(await requestLocationPermission())) {
				setStatus("denied")
				setError("Location permission is required to use your current position.")
				return null
			}

			const current = await getDevicePosition()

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

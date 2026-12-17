import type { CurrentLocation } from "./useCurrentLocation.types"

const LOCATION_TIMEOUT_MS = 6000
const MAX_CACHED_AGE_MS = 120_000

export function hasLocationServicesEnabled(): boolean {
	return typeof navigator !== "undefined" && "geolocation" in navigator
}

export async function requestLocationPermission(): Promise<boolean> {
	if (!hasLocationServicesEnabled()) {
		return false
	}

	if (typeof navigator.permissions !== "undefined") {
		try {
			const status = await navigator.permissions.query({ name: "geolocation" })
			if (status.state === "denied") {
				return false
			}
		} catch {
			// Permission query is not supported in every browser.
		}
	}

	return true
}

export function getDevicePosition(_profile?: string): Promise<CurrentLocation | null> {
	return new Promise((resolve, reject) => {
		if (!hasLocationServicesEnabled()) {
			resolve(null)
			return
		}

		navigator.geolocation.getCurrentPosition(
			(position) => {
				resolve({
					latitude: position.coords.latitude,
					longitude: position.coords.longitude,
					accuracy: position.coords.accuracy ?? null
				})
			},
			(positionError) => {
				if (positionError.code === positionError.PERMISSION_DENIED) {
					reject(
						new Error("Location permission is required to use your current position.")
					)
					return
				}

				reject(
					new Error(
						"Could not get a location fix. Check that location services are enabled and try again."
					)
				)
			},
			{
				enableHighAccuracy: false,
				maximumAge: MAX_CACHED_AGE_MS,
				timeout: LOCATION_TIMEOUT_MS
			}
		)
	})
}

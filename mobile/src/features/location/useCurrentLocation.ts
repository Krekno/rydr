import { reverseGeocode } from "@/features/geocoding/nominatim"
import * as Location from "expo-location"
import { useCallback, useState } from "react"

export type LocationStatus = "idle" | "loading" | "ready" | "denied" | "error"

export interface CurrentLocation {
	latitude: number
	longitude: number
	accuracy: number | null
	address: string | null
}

export function useCurrentLocation() {
	const [status, setStatus] = useState<LocationStatus>("idle")
	const [location, setLocation] = useState<CurrentLocation | null>(null)
	const [error, setError] = useState<string | null>(null)

	const requestLocation = useCallback(async () => {
		setStatus("loading")
		setError(null)

		try {
			const permission = await Location.requestForegroundPermissionsAsync()

			if (permission.status !== Location.PermissionStatus.GRANTED) {
				setStatus("denied")
				setError("Location permission is required to use your current position.")
				return null
			}

			const position = await Location.getCurrentPositionAsync({
				accuracy: Location.Accuracy.Balanced
			})

			const latitude = position.coords.latitude
			const longitude = position.coords.longitude
			const address = await reverseGeocode(latitude, longitude)

			const current: CurrentLocation = {
				latitude,
				longitude,
				accuracy: position.coords.accuracy ?? null,
				address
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

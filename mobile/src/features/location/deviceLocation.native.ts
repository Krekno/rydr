import { Location as DeviceLocation, LocationProfile } from "expo-location/next"

import type { CurrentLocation } from "./useCurrentLocation.types"

const LOCATION_TIMEOUT_SECONDS = 6
const MAX_CACHED_AGE_SECONDS = 120

export function hasLocationServicesEnabled(): boolean {
	return DeviceLocation.hasLocationServicesEnabled()
}

export async function requestLocationPermission(): Promise<boolean> {
	const permission = await DeviceLocation.requestForegroundPermissions()
	return permission.granted
}

export async function getDevicePosition(
	profile: LocationProfile = LocationProfile.DEFAULT
): Promise<CurrentLocation | null> {
	const position = await DeviceLocation.getPosition({
		maxCachedAge: MAX_CACHED_AGE_SECONDS,
		timeout: LOCATION_TIMEOUT_SECONDS,
		profile
	})

	if (!position) {
		return null
	}

	return {
		latitude: position.coordinates.latitude,
		longitude: position.coordinates.longitude,
		accuracy: position.horizontalAccuracy
	}
}

const EARTH_RADIUS_METERS = 6_371_000

export interface Coordinate {
	latitude: number
	longitude: number
}

function toRadians(value: number): number {
	return (value * Math.PI) / 180
}

export function distanceMeters(a: Coordinate, b: Coordinate): number {
	const lat1 = toRadians(a.latitude)
	const lat2 = toRadians(b.latitude)
	const deltaLat = toRadians(b.latitude - a.latitude)
	const deltaLon = toRadians(b.longitude - a.longitude)

	const haversine =
		Math.sin(deltaLat / 2) ** 2 +
		Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2

	return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(haversine))
}

export function formatDistance(meters: number): string {
	if (!Number.isFinite(meters) || meters < 0) {
		return "—"
	}

	if (meters < 1000) {
		return `${Math.round(meters)} m`
	}

	return `${(meters / 1000).toFixed(1)} km`
}

export function formatDuration(seconds: number): string {
	if (!Number.isFinite(seconds) || seconds < 0) {
		return "—"
	}

	const minutes = Math.max(1, Math.round(seconds / 60))
	return `${minutes} min`
}

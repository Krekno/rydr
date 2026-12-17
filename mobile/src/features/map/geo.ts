import type { MapPoint } from "./RydrMap.types"

export type MapBounds = [
	west: number,
	south: number,
	east: number,
	north: number
]

const SINGLE_POINT_PADDING = 0.012

export function toLngLat(point: MapPoint): [number, number] {
	return [point.longitude, point.latitude]
}

export function cleanRouteCoordinates(
	coordinates: [number, number][] | null | undefined
): [number, number][] {
	if (!coordinates) {
		return []
	}

	return coordinates.filter(
		([longitude, latitude]) =>
			Number.isFinite(longitude) &&
			Number.isFinite(latitude) &&
			Math.abs(longitude) <= 180 &&
			Math.abs(latitude) <= 90
	)
}

export function routeFeature(
	coordinates: [number, number][]
): GeoJSON.Feature<GeoJSON.LineString> | null {
	const cleaned = cleanRouteCoordinates(coordinates)
	if (cleaned.length < 2) {
		return null
	}

	return {
		type: "Feature",
		properties: {},
		geometry: {
			type: "LineString",
			coordinates: cleaned
		}
	}
}

export function boundsForPoints(
	points: (MapPoint | null | undefined)[],
	coordinates: [number, number][] = []
): MapBounds | null {
	const lngLats: [number, number][] = []

	for (const point of points) {
		if (point) {
			lngLats.push(toLngLat(point))
		}
	}

	lngLats.push(...cleanRouteCoordinates(coordinates))

	if (lngLats.length === 0) {
		return null
	}

	let west = lngLats[0][0]
	let east = lngLats[0][0]
	let south = lngLats[0][1]
	let north = lngLats[0][1]

	for (const [longitude, latitude] of lngLats) {
		west = Math.min(west, longitude)
		east = Math.max(east, longitude)
		south = Math.min(south, latitude)
		north = Math.max(north, latitude)
	}

	if (west === east) {
		west -= SINGLE_POINT_PADDING
		east += SINGLE_POINT_PADDING
	}

	if (south === north) {
		south -= SINGLE_POINT_PADDING
		north += SINGLE_POINT_PADDING
	}

	return [west, south, east, north]
}

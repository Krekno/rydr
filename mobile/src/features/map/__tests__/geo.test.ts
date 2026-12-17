import {
	boundsForPoints,
	cleanRouteCoordinates,
	routeFeature,
	toLngLat
} from "@/features/map/geo"

describe("map geo helpers", () => {
	test("converts map points to longitude/latitude pairs", () => {
		expect(toLngLat({ latitude: 41.6771, longitude: 26.5557 })).toEqual([
			26.5557, 41.6771
		])
	})

	test("filters invalid route coordinates", () => {
		expect(
			cleanRouteCoordinates([
				[26.55, 41.67],
				[Number.NaN, 41.68],
				[200, 41.68],
				[26.56, 91]
			])
		).toEqual([[26.55, 41.67]])
	})

	test("builds a GeoJSON line feature from a valid route", () => {
		const feature = routeFeature([
			[26.55, 41.67],
			[26.56, 41.68]
		])

		expect(feature?.geometry.type).toBe("LineString")
		expect(feature?.geometry.coordinates).toEqual([
			[26.55, 41.67],
			[26.56, 41.68]
		])
		expect(routeFeature([[26.55, 41.67]])).toBeNull()
	})

	test("computes bounds for points and route coordinates", () => {
		expect(
			boundsForPoints(
				[{ latitude: 41.67, longitude: 26.55 }, { latitude: 41.69, longitude: 26.58 }],
				[[26.54, 41.66]]
			)
		).toEqual([26.54, 41.66, 26.58, 41.69])
	})

	test("expands bounds around a single point", () => {
		expect(
			boundsForPoints([{ latitude: 41.67, longitude: 26.55 }])
		).toEqual([26.538, 41.658, 26.562, 41.682])
		expect(boundsForPoints([])).toBeNull()
	})
})

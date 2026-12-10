import { distanceMeters, formatDistance, formatDuration } from "@/lib/geo"

describe("geo", () => {
	test("returns zero for the same point", () => {
		expect(
			distanceMeters(
				{ latitude: 41.0082, longitude: 28.9784 },
				{ latitude: 41.0082, longitude: 28.9784 }
			)
		).toBe(0)
	})

	test("computes a plausible Istanbul distance", () => {
		const meters = distanceMeters(
			{ latitude: 41.0082, longitude: 28.9784 },
			{ latitude: 41.0369, longitude: 28.985 }
		)

		expect(meters).toBeGreaterThan(3000)
		expect(meters).toBeLessThan(3500)
	})

	test("formats distances and durations", () => {
		expect(formatDistance(500)).toBe("500 m")
		expect(formatDistance(1500)).toBe("1.5 km")
		expect(formatDuration(600)).toBe("10 min")
		expect(formatDuration(30)).toBe("1 min")
	})
})

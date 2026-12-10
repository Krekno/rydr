import {
	clearNominatimCache,
	searchPlaces
} from "@/features/geocoding/nominatim"

const originalFetch = globalThis.fetch

function jsonResponse(body: unknown): Response {
	return {
		ok: true,
		status: 200,
		json: async () => body
	} as unknown as Response
}

describe("Nominatim search", () => {
	beforeEach(() => {
		clearNominatimCache()
		globalThis.fetch = jest.fn() as unknown as typeof fetch
	})

	afterAll(() => {
		globalThis.fetch = originalFetch
	})

	test("does not call the network for short queries", async () => {
		const places = await searchPlaces("ab")

		expect(places).toEqual([])
		expect(globalThis.fetch).not.toHaveBeenCalled()
	})

	test("maps search results", async () => {
		(globalThis.fetch as jest.Mock).mockResolvedValue(
			jsonResponse([
				{
					place_id: 123,
					display_name: "Istanbul, Turkey",
					lat: "41.0082",
					lon: "28.9784",
					type: "city"
				}
			])
		)

		const places = await searchPlaces("Istanbul")

		expect(places).toEqual([
			{
				placeId: "123",
				displayName: "Istanbul, Turkey",
				latitude: 41.0082,
				longitude: 28.9784,
				type: "city"
			}
		])

		const [url] = (globalThis.fetch as jest.Mock).mock.calls[0]
		expect(url).toContain("nominatim.openstreetmap.org/search")
		expect(url).toContain("q=Istanbul")
	})

	test("caches repeated searches", async () => {
		(globalThis.fetch as jest.Mock).mockResolvedValue(
			jsonResponse([
				{
					place_id: 1,
					display_name: "Ankara, Turkey",
					lat: "39.9334",
					lon: "32.8597",
					type: "city"
				}
			])
		)

		await searchPlaces("Ankara")
		await searchPlaces("Ankara")

		expect(globalThis.fetch).toHaveBeenCalledTimes(1)
	})
})

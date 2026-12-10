import { AppError } from "@/lib/errors"
import { Platform } from "react-native"

const NOMINATIM_BASE_URL = "https://nominatim.openstreetmap.org"
const REQUEST_INTERVAL_MS = 1000
const CACHE_TTL_MS = 5 * 60 * 1000
const USER_AGENT = "Rydr/1.0"

export const NOMINATIM_ATTRIBUTION = "© OpenStreetMap contributors"

export interface PlaceResult {
	placeId: string
	displayName: string
	latitude: number
	longitude: number
	type: string | null
}

interface NominatimPlace {
	place_id: number | string
	display_name: string
	lat: string
	lon: string
	type?: string
}

interface CacheEntry {
	expiresAt: number
	places: PlaceResult[]
}

const searchCache = new Map<string, CacheEntry>()
const reverseCache = new Map<string, { expiresAt: number; address: string | null }>()

let lastRequestAt = 0
let requestChain: Promise<void> = Promise.resolve()

function requestHeaders(): Record<string, string> {
	const headers: Record<string, string> = {
		Accept: "application/json",
		"Accept-Language": "en"
	}

	if (Platform.OS !== "web") {
		headers["User-Agent"] = USER_AGENT
	}

	return headers
}

function throttled<T>(task: () => Promise<T>): Promise<T> {
	const run = requestChain.then(async () => {
		const waitMs = Math.max(0, REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt))
		if (waitMs > 0) {
			await new Promise((resolve) => setTimeout(resolve, waitMs))
		}

		lastRequestAt = Date.now()
		return task()
	})

	requestChain = run.then(
		() => undefined,
		() => undefined
	)

	return run
}

function toPlace(place: NominatimPlace): PlaceResult {
	return {
		placeId: String(place.place_id),
		displayName: place.display_name,
		latitude: Number(place.lat),
		longitude: Number(place.lon),
		type: place.type ?? null
	}
}

export async function searchPlaces(query: string, limit = 5): Promise<PlaceResult[]> {
	const normalized = query.trim()

	if (normalized.length < 3) {
		return []
	}

	const cacheKey = `${normalized.toLowerCase()}|${limit}`
	const cached = searchCache.get(cacheKey)

	if (cached && cached.expiresAt > Date.now()) {
		return cached.places
	}

	const params = new URLSearchParams({
		format: "jsonv2",
		q: normalized,
		limit: String(limit),
		addressdetails: "1",
		"accept-language": "en"
	})

	const places = await throttled(async () => {
		const response = await fetch(`${NOMINATIM_BASE_URL}/search?${params}`, {
			headers: requestHeaders()
		})

		if (!response.ok) {
			throw new AppError("Location search is unavailable. Try again.", response.status)
		}

		const data = (await response.json()) as NominatimPlace[]
		return data.map(toPlace)
	})

	searchCache.set(cacheKey, {
		expiresAt: Date.now() + CACHE_TTL_MS,
		places
	})

	return places
}

export async function reverseGeocode(
	latitude: number,
	longitude: number
): Promise<string | null> {
	const cacheKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`
	const cached = reverseCache.get(cacheKey)

	if (cached && cached.expiresAt > Date.now()) {
		return cached.address
	}

	const params = new URLSearchParams({
		format: "jsonv2",
		lat: String(latitude),
		lon: String(longitude),
		"accept-language": "en"
	})

	try {
		const address = await throttled(async () => {
			const response = await fetch(`${NOMINATIM_BASE_URL}/reverse?${params}`, {
				headers: requestHeaders()
			})

			if (!response.ok) {
				return null
			}

			const data = (await response.json()) as { display_name?: string }
			return data.display_name ?? null
		})

		reverseCache.set(cacheKey, {
			expiresAt: Date.now() + CACHE_TTL_MS,
			address
		})

		return address
	} catch {
		return null
	}
}

export function clearNominatimCache(): void {
	searchCache.clear()
	reverseCache.clear()
}

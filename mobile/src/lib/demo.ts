export const DEMO = __DEV__ && process.env.NODE_ENV !== "test" &&
	process.env.EXPO_PUBLIC_DEMO_MODE !== "false"

export const demoEmail = "demo@rydr.app"
export const driverEmail = "surucu@rydr.app"
export const demoPassword = "Rydr2026!"
export const origin = {
	latitude: 41.6771, longitude: 26.5557, address: "Edirne Merkez", accuracy: null
}

export const places = [
	{ displayName: "Selimiye Camii, Edirne Merkez", latitude: 41.6781, longitude: 26.5594 },
	{ displayName: "Lozan Anıtı, Karaağaç", latitude: 41.6524, longitude: 26.5201 },
	{ displayName: "Meriç Köprüsü, Edirne", latitude: 41.6634, longitude: 26.5525 },
	{ displayName: "Saraçlar Caddesi, Edirne Merkez", latitude: 41.6741, longitude: 26.5528 },
	{ displayName: "II. Bayezid Külliyesi, Yeniimaret", latitude: 41.6854, longitude: 26.543 },
	{ displayName: "Üç Şerefeli Cami, Edirne Merkez", latitude: 41.6791, longitude: 26.5524 },
	{ displayName: "Karaağaç Tren Garı, Karaağaç", latitude: 41.6516, longitude: 26.5198 },
	{ displayName: "Edirne Merkez, Eski Cami", latitude: origin.latitude, longitude: origin.longitude }
].map(place => ({ ...place, placeId: place.displayName, type: "place" }))

export function placeName(latitude: number, longitude: number) {
	if (DEMO) {
		if (latitude === origin.latitude && longitude === origin.longitude) return origin.address
		const place = places.find(p => p.latitude === latitude && p.longitude === longitude)
		if (place) return place.displayName
	}
	return latitude.toFixed(4) + ", " + longitude.toFixed(4)
}

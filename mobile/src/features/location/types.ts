export interface DriverLocation {
	driverId: string
	latitude: number
	longitude: number
	bearing: number | null
	speed: number | null
	activeTripId: string | null
	lastSeen: string
}

export interface NearbyDriver {
	driverId: string
	latitude: number
	longitude: number
	distanceKm: number
	bearing: number | null
	speed: number | null
	lastSeen: string
}

export interface DriverLocationPing {
	driverId: string
	latitude: number
	longitude: number
	bearing?: number | null
	speed?: number | null
	activeTripId?: string | null
}

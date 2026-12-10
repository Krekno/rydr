import api from "@/lib/api"
import type {
	DriverLocation,
	DriverLocationPing,
	NearbyDriver
} from "./types"

export async function pingDriverLocation(payload: DriverLocationPing): Promise<void> {
	await api.post("/api/locations/drivers/ping", payload)
}

export async function getDriverLocation(driverId: string): Promise<DriverLocation> {
	const response = await api.get<DriverLocation>(`/api/locations/drivers/${driverId}`)
	return response.data
}

export async function getNearbyDrivers(
	latitude: number,
	longitude: number,
	radiusKm = 5,
	limit = 10
): Promise<NearbyDriver[]> {
	const response = await api.get<NearbyDriver[]>("/api/locations/drivers/nearby", {
		params: { lat: latitude, lon: longitude, radiusKm, limit }
	})
	return response.data
}

export async function setDriverOffline(driverId: string): Promise<void> {
	await api.delete(`/api/locations/drivers/${driverId}`)
}

import api from "@/lib/api"
import type { DriverProfile, DriverStatus, Vehicle } from "@/types/driver"

export async function getDriverProfile(): Promise<DriverProfile> {
	const response = await api.get<DriverProfile>("/api/drivers/me")
	return response.data
}

export async function getDriver(driverId: string): Promise<DriverProfile> {
	const response = await api.get<DriverProfile>(`/api/drivers/${driverId}`)
	return response.data
}

export async function applyAsDriver(): Promise<DriverProfile> {
	const response = await api.post<DriverProfile>("/api/drivers/apply")
	return response.data
}

export async function setDriverStatus(status: DriverStatus): Promise<DriverProfile> {
	const response = await api.patch<DriverProfile>("/api/drivers/me/status", { status })
	return response.data
}

export async function getVehicles(): Promise<Vehicle[]> {
	const response = await api.get<Vehicle[]>("/api/drivers/me/vehicles")
	return response.data
}

export async function addVehicle(payload: Omit<Vehicle, "id">): Promise<Vehicle> {
	const response = await api.post<Vehicle>("/api/drivers/me/vehicles", payload)
	return response.data
}

export async function deleteVehicle(vehicleId: string): Promise<void> {
	await api.delete(`/api/drivers/me/vehicles/${vehicleId}`)
}

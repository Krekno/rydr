import api from "@/lib/api"
import type { PageResponse, Trip } from "@/types/trip"

export interface TripPointPayload {
	pickupLatitude: number
	pickupLongitude: number
	destinationLatitude: number
	destinationLongitude: number
}

export interface TripEstimate {
	distanceMeters: number
	durationSeconds: number
	fare: number
	currency: string
}

export interface RouteGeometry {
	type: "LineString"
	coordinates: [number, number][]
}

export interface TripRoute {
	distanceMeters: number
	durationSeconds: number
	geometry: RouteGeometry | null
}

export interface DriverOffer {
	offerId: string
	tripId: string
	driverId: string
	duration: number
	expiresAt: string
}

export interface RiderSummary {
	id: string
	firstName: string
	lastName: string
	countryCode: string
	phoneNumber: string
}

export async function estimateTrip(payload: TripPointPayload): Promise<TripEstimate> {
	const response = await api.post<TripEstimate>("/api/trip/estimate", payload)
	return response.data
}

export async function getTripRoute(payload: TripPointPayload): Promise<TripRoute> {
	const response = await api.post<TripRoute>("/api/trip/route", payload)
	return response.data
}

export async function createTrip(payload: TripPointPayload): Promise<Trip> {
	const response = await api.post<Trip>("/api/trip", payload)
	return response.data
}

export async function getActiveTrip(): Promise<Trip | null> {
	const response = await api.get<Trip>("/api/trip/active")
	return response.data
}

export async function getTrip(tripId: string): Promise<Trip> {
	const response = await api.get<Trip>(`/api/trip/${tripId}`)
	return response.data
}

export async function cancelTrip(tripId: string): Promise<Trip> {
	const response = await api.post<Trip>(`/api/trip/cancel/${tripId}`)
	return response.data
}

export async function getTripHistory(page = 0, size = 20): Promise<PageResponse<Trip>> {
	const response = await api.get<PageResponse<Trip>>("/api/trip/history", {
		params: { page, size }
	})
	return response.data
}

export async function getDriverTripHistory(page = 0, size = 20): Promise<PageResponse<Trip>> {
	const response = await api.get<PageResponse<Trip>>("/api/trip/history/driver", {
		params: { page, size }
	})
	return response.data
}

export async function getCurrentOffer(): Promise<DriverOffer | null> {
	const response = await api.get<DriverOffer>("/api/trip/offers/current")
	return response.data
}

export async function acceptOffer(offerId: string): Promise<Trip> {
	const response = await api.post<Trip>(`/api/trip/offers/${offerId}/accept`)
	return response.data
}

export async function rejectOffer(offerId: string): Promise<void> {
	await api.post(`/api/trip/offers/${offerId}/reject`)
}

export async function arriveAtPickup(tripId: string): Promise<Trip> {
	const response = await api.post<Trip>(`/api/trip/arrived/${tripId}`)
	return response.data
}

export async function startTrip(tripId: string): Promise<Trip> {
	const response = await api.post<Trip>(`/api/trip/start/${tripId}`)
	return response.data
}

export async function completeTrip(tripId: string): Promise<Trip> {
	const response = await api.post<Trip>(`/api/trip/complete/${tripId}`)
	return response.data
}

export async function getRiderSummary(tripId: string): Promise<RiderSummary> {
	const response = await api.get<RiderSummary>(`/api/trip/${tripId}/rider`)
	return response.data
}

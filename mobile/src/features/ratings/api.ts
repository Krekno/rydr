import api from "@/lib/api"
import type {
	CreateRatingPayload,
	Rating,
	UpdateRatingPayload
} from "./types"

export async function createRating(payload: CreateRatingPayload): Promise<Rating> {
	const response = await api.post<Rating>("/api/ratings", payload)
	return response.data
}

export async function updateRating(payload: UpdateRatingPayload): Promise<Rating> {
	const response = await api.put<Rating>("/api/ratings", payload)
	return response.data
}

export async function deleteRating(ratingId: string): Promise<void> {
	await api.delete(`/api/ratings/${ratingId}`)
}

export async function getRating(ratingId: string): Promise<Rating> {
	const response = await api.get<Rating>(`/api/ratings/${ratingId}`)
	return response.data
}

export async function getCustomerRatings(): Promise<Rating[]> {
	const response = await api.get<Rating[]>("/api/ratings/customer")
	return response.data
}

export async function getDriverRatings(driverId: string): Promise<Rating[]> {
	const response = await api.get<Rating[]>(`/api/ratings/driver/${driverId}`)
	return response.data
}

export async function getDriverAverage(driverId: string): Promise<number> {
	const response = await api.get<number>(`/api/ratings/driver/${driverId}/average`)
	return response.data
}

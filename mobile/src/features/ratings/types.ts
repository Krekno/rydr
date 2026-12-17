export interface Rating {
	id: string
	tripId: string
	driverId: string
	customerId: string
	score?: number
	comment: string | null
	createdAt: string
}

export interface CreateRatingPayload {
	tripId: string
	driverId: string
	score?: number
	comment?: string
}

export interface UpdateRatingPayload {
	ratingId: string
	score?: number
	comment?: string
}

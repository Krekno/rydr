export type TripStatus =
	| "REQUESTED"
	| "DRIVER_ASSIGNED"
	| "DRIVER_ARRIVED"
	| "IN_PROGRESS"
	| "COMPLETED"
	| "CANCELLED"
	| "NO_DRIVER_AVAILABLE"

export interface Trip {
	id: string
	customerId: string
	driverId: string | null
	status: TripStatus
	pickupLatitude: number
	pickupLongitude: number
	destinationLatitude: number
	destinationLongitude: number
	fare: number
	createdAt: string
	startedAt: string | null
	completedAt: string | null
	cancelledAt: string | null
}

export interface PageResponse<T> {
	content: T[]
	page: number
	size: number
	totalElements: number
	totalPages: number
}

export const ACTIVE_TRIP_STATUSES: TripStatus[] = [
	"REQUESTED",
	"DRIVER_ASSIGNED",
	"DRIVER_ARRIVED",
	"IN_PROGRESS"
]

export function isActiveTrip(trip: Trip): boolean {
	return ACTIVE_TRIP_STATUSES.includes(trip.status)
}

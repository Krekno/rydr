export type DriverStatus = "OFFLINE" | "AVAILABLE" | "ON_TRIP"

export interface Vehicle {
	id: string
	make: string
	model: string
	year: number
	color: string
	licensePlate: string
}

export interface DriverProfile {
	id: string
	userId: string
	firstName: string
	lastName: string
	email: string
	countryCode: string
	phoneNumber: string
	status: DriverStatus
	ratingAverage: number | null
	ratingCount: number
	isVerified: boolean
	createdAt: string
	vehicles: Vehicle[]
}

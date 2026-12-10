export type UserRole = "ROLE_USER" | "ROLE_DRIVER" | "ROLE_ADMIN"

export interface User {
	id: string
	firstName: string
	lastName: string
	email: string
	countryCode: string
	phoneNumber: string
	role: UserRole
}

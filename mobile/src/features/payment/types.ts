export interface Card {
	id: string
	lastFour: string
	alias: string
	isDefault: boolean
	createdAt: string
}

export interface CreateCardPayload {
	cardAlias: string
	expireYear: string
	expireMonth: string
	cardNumber: string
	cardHolderName: string
}

export interface Buyer {
	id: string
	name: string
	surname: string
	email: string
	gsmNumber: string | null
	city: string | null
	country: string | null
}

export interface BuyerPayload {
	name: string
	surname: string
	identityNumber: string
	email: string
	gsmNumber?: string
	registrationAddress?: string
	city?: string
	country?: string
}

export type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED"

export interface Payment {
	id: string
	tripId: string
	passengerId: string
	amount: number | null
	currency: string
	iyzicoPaymentId: string | null
	conversationId: string | null
	status: PaymentStatus
	errorCode: string | null
	errorMessage: string | null
	createdAt: string
	updatedAt: string
}

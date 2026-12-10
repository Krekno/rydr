import api from "@/lib/api"
import type { PageResponse } from "@/types/trip"
import type {
	Buyer,
	BuyerPayload,
	Card,
	CreateCardPayload,
	Payment
} from "./types"

export async function getBuyer(): Promise<Buyer> {
	const response = await api.get<Buyer>("/api/buyer")
	return response.data
}

export async function saveBuyer(payload: BuyerPayload): Promise<Buyer> {
	const response = await api.post<Buyer>("/api/buyer", payload)
	return response.data
}

export async function deleteBuyer(): Promise<void> {
	await api.delete("/api/buyer")
}

export async function getCards(): Promise<Card[]> {
	const response = await api.get<Card[]>("/api/card")
	return response.data
}

export async function addCard(payload: CreateCardPayload): Promise<Card> {
	const response = await api.post<Card>("/api/card", payload)
	return response.data
}

export async function setDefaultCard(cardId: string): Promise<Card> {
	const response = await api.patch<Card>(`/api/card/${cardId}/default`)
	return response.data
}

export async function deleteCard(cardId: string): Promise<void> {
	await api.delete(`/api/card/${cardId}`)
}

export async function getMyPayments(page = 0, size = 20): Promise<PageResponse<Payment>> {
	const response = await api.get<PageResponse<Payment>>("/api/payments/me", {
		params: { page, size }
	})
	return response.data
}

export async function getPayment(paymentId: string): Promise<Payment> {
	const response = await api.get<Payment>(`/api/payments/${paymentId}`)
	return response.data
}

export async function getTripPayment(tripId: string): Promise<Payment> {
	const response = await api.get<Payment>(`/api/payments/trip/${tripId}`)
	return response.data
}

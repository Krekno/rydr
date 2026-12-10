import { toAppError } from "@/lib/errors"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
	addCard,
	deleteBuyer,
	deleteCard,
	getBuyer,
	getCards,
	getMyPayments,
	getPayment,
	getTripPayment,
	saveBuyer,
	setDefaultCard
} from "./api"
import type {
	BuyerPayload,
	CreateCardPayload,
	Payment
} from "./types"
import type { PageResponse } from "@/types/trip"

export const paymentKeys = {
	all: ["payments"] as const,
	list: (page: number, size: number) => ["payments", "list", page, size] as const,
	trip: (tripId: string) => ["payments", "trip", tripId] as const,
	buyer: ["payments", "buyer"] as const,
	cards: ["payments", "cards"] as const
}

export function useBuyer() {
	return useQuery({
		queryKey: paymentKeys.buyer,
		queryFn: async () => {
			try {
				return await getBuyer()
			} catch (error) {
				if (toAppError(error).status === 404) {
					return null
				}
				throw error
			}
		}
	})
}

export function useCards(enabled = true) {
	return useQuery({
		queryKey: paymentKeys.cards,
		queryFn: getCards,
		enabled
	})
}

export function useMyPayments(page = 0, size = 20) {
	return useQuery<PageResponse<Payment>>({
		queryKey: paymentKeys.list(page, size),
		queryFn: () => getMyPayments(page, size)
	})
}

export function useTripPayment(tripId: string | undefined, enabled = true) {
	return useQuery({
		queryKey: paymentKeys.trip(tripId ?? "missing"),
		queryFn: async () => {
			try {
				return await getTripPayment(tripId as string)
			} catch (error) {
				if (toAppError(error).status === 404) {
					return null
				}
				throw error
			}
		},
		enabled: Boolean(tripId) && enabled
	})
}

export function useSaveBuyer() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: (payload: BuyerPayload) => saveBuyer(payload),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: paymentKeys.all })
		}
	})
}

export function useDeleteBuyer() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: deleteBuyer,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: paymentKeys.all })
		}
	})
}

export function useAddCard() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: (payload: CreateCardPayload) => addCard(payload),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: paymentKeys.cards })
		}
	})
}

export function useSetDefaultCard() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: setDefaultCard,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: paymentKeys.cards })
		}
	})
}

export function useDeleteCard() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: deleteCard,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: paymentKeys.cards })
		}
	})
}

export function usePayment(paymentId: string | undefined) {
	return useQuery({
		queryKey: ["payments", "detail", paymentId ?? "missing"],
		queryFn: () => getPayment(paymentId as string),
		enabled: Boolean(paymentId)
	})
}

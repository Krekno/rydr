import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
	createRating,
	deleteRating,
	getCustomerRatings,
	updateRating
} from "./api"
import type {
	CreateRatingPayload,
	UpdateRatingPayload
} from "./types"

export const ratingKeys = {
	all: ["ratings"] as const,
	customer: ["ratings", "customer"] as const,
	driver: (driverId: string) => ["ratings", "driver", driverId] as const
}

export function useCustomerRatings(enabled = true) {
	return useQuery({
		queryKey: ratingKeys.customer,
		enabled,
		queryFn: getCustomerRatings
	})
}

export function useCreateRating() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: (payload: CreateRatingPayload) => createRating(payload),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: ratingKeys.all })
		}
	})
}

export function useUpdateRating() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: (payload: UpdateRatingPayload) => updateRating(payload),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: ratingKeys.all })
		}
	})
}

export function useDeleteRating() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: deleteRating,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: ratingKeys.all })
		}
	})
}

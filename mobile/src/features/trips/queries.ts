import { DEMO } from "@/lib/demo"
import { toAppError } from "@/lib/errors"
import { isActiveTrip, type PageResponse, type Trip } from "@/types/trip"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
	cancelTrip,
	getActiveTrip,
	getCurrentOffer,
	getDriverTripHistory,
	getRiderSummary,
	getTrip,
	getTripHistory
} from "./api"

export const tripKeys = {
	all: ["trips"] as const,
	active: ["trips", "active"] as const,
	history: (page: number, size: number) => ["trips", "history", page, size] as const,
	driverHistory: (page: number, size: number) =>
		["trips", "driver-history", page, size] as const,
	detail: (tripId: string) => ["trips", "detail", tripId] as const,
	rider: (tripId: string) => ["trips", "rider", tripId] as const,
	offer: ["trips", "offer"] as const
}

export function useActiveTrip() {
	return useQuery({
		queryKey: tripKeys.active,
		refetchInterval: query => DEMO && query.state.data ? 2000 : false,
		queryFn: async () => {
			try {
				return await getActiveTrip()
			} catch (error) {
				if (toAppError(error).status === 404) {
					return null
				}
				throw error
			}
		}
	})
}

export function useTripHistory(page = 0, size = 20) {
	return useQuery<PageResponse<Trip>>({
		queryKey: tripKeys.history(page, size),
		staleTime: DEMO ? 0 : 15000,
		queryFn: () => getTripHistory(page, size)
	})
}

export function useDriverTripHistory(page = 0, size = 20) {
	return useQuery<PageResponse<Trip>>({
		queryKey: tripKeys.driverHistory(page, size),
		queryFn: () => getDriverTripHistory(page, size)
	})
}

export function useTrip(tripId: string | undefined) {
	return useQuery({
		queryKey: tripKeys.detail(tripId ?? "missing"),
		queryFn: () => getTrip(tripId as string),
		refetchInterval: query => DEMO && query.state.data && isActiveTrip(query.state.data) ? 1000 : false,
		enabled: Boolean(tripId)
	})
}

export function useRiderSummary(tripId: string | undefined, enabled = true) {
	return useQuery({
		queryKey: tripKeys.rider(tripId ?? "missing"),
		queryFn: () => getRiderSummary(tripId as string),
		enabled: Boolean(tripId) && enabled
	})
}

export function useCurrentOffer(enabled = true) {
	return useQuery({
		queryKey: tripKeys.offer,
		queryFn: async () => {
			try {
				return await getCurrentOffer()
			} catch (error) {
				if (toAppError(error).status === 404) {
					return null
				}
				throw error
			}
		},
		enabled
	})
}

export function useCancelTrip() {
	const queryClient = useQueryClient()

	return useMutation({
		mutationFn: cancelTrip,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: tripKeys.all })
		}
	})
}

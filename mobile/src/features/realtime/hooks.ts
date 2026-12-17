import type { IMessage } from "@stomp/stompjs"
import { useEffect, useRef } from "react"
import { useRealtime } from "./RealtimeProvider"

export interface TripEvent {
	eventId: string
	tripId: string
	customerId: string
	driverId: string | null
	status: string
	occurredAt: string
}

export interface DriverOfferEvent {
	fare?: number
	pickup?: string
	destination?: string
	offerId: string
	tripId: string
	driverId: string
	duration: number
	expiresAt: string
}

export interface DriverLocationEvent {
	driverId: string
	latitude: number
	longitude: number
	bearing: number | null
	speed: number | null
	activeTripId: string | null
	timestamp: string
}

export function useStompSubscription<T>(
	destination: string | null | undefined,
	onMessage: (payload: T) => void,
	enabled = true
) {
	const { client, connected } = useRealtime()
	const handlerRef = useRef(onMessage)

	useEffect(() => {
		handlerRef.current = onMessage
	}, [onMessage])

	useEffect(() => {
		if (!enabled || !client || !connected || !destination) {
			return
		}

		const deliver = (message: IMessage) => {
			try {
				handlerRef.current(JSON.parse(message.body) as T)
			} catch {
				// Ignore malformed payloads.
			}
		}

		const subscription = client.subscribe(destination, deliver)
		return () => subscription.unsubscribe()
	}, [client, connected, destination, enabled])
}

export function useTripEvents(
	onEvent: (event: TripEvent) => void,
	enabled = true
) {
	useStompSubscription<TripEvent>("/user/queue/trips", onEvent, enabled)
}

export function useDriverOffers(
	onOffer: (offer: DriverOfferEvent) => void,
	enabled = true
) {
	useStompSubscription<DriverOfferEvent>("/user/queue/offers", onOffer, enabled)
}

export function useTripLocation(
	tripId: string | undefined,
	onLocation: (location: DriverLocationEvent) => void,
	enabled = true
) {
	useStompSubscription<DriverLocationEvent>(
		tripId ? `/topic/trips/${tripId}/driver-location` : null,
		onLocation,
		enabled && Boolean(tripId)
	)
}

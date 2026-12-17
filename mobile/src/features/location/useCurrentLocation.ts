import { DEMO, origin } from "@/lib/demo"
import { reverseGeocode } from "@/features/geocoding/nominatim"
import * as Location from "expo-location"
import { useFocusEffect } from "expo-router"
import { useCallback, useRef, useState } from "react"
import { Alert } from "react-native"

export type LocationStatus = "idle" | "loading" | "ready" | "denied" | "error"
export interface CurrentLocation {
	latitude: number
	longitude: number
	accuracy: number | null
	address: string | null
}

// Shared across the map, booking and driver tabs for this demo session.
let useEdirne = false

function gpsPoint({ coords }: Location.LocationObject): CurrentLocation {
	const { latitude, longitude, accuracy } = coords
	return { latitude, longitude, accuracy, address: "GPS · " + latitude.toFixed(5) + ", " + longitude.toFixed(5) }
}

export function useCurrentLocation(follow = false) {
	const [status, setStatus] = useState<LocationStatus>("idle")
	const [location, setLocation] = useState<CurrentLocation | null>(null)
	const [error, setError] = useState<string | null>(null)
	const generation = useRef(0)
	const watch = useRef<Location.LocationSubscription | null>(null)
	const stop = useCallback(() => {
		generation.current++
		watch.current?.remove()
		watch.current = null
	}, [])

	const requestLocation = useCallback(async (forceGps = false) => {
		stop()
		const token = generation.current
		setError(null)
		function fallback(reason: LocationStatus) {
			if (token !== generation.current) return null
			setStatus(reason)
			if (reason !== "ready") setError(DEMO
				? "GPS konumu alınamadı. Edirne Merkez gösteriliyor."
				: "Konum iznini ve konum servislerini kontrol et.")
			const point = DEMO ? { ...origin, address: reason === "ready" ? origin.address : "Edirne Merkez · GPS kapalı" } : null
			setLocation(point)
			return point
		}
		if (forceGps) useEdirne = false
		if (DEMO && useEdirne) return fallback("ready")
		setStatus("loading")
		let timer: ReturnType<typeof setTimeout> | undefined
		try {
			const permission = await Location.requestForegroundPermissionsAsync()
			if (token !== generation.current) return null
			if (!permission.granted) return fallback("denied")
			const options = { accuracy: Location.Accuracy.High }
			const position = await Promise.race([
				Location.getCurrentPositionAsync(options),
				new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 12000) })
			])
			if (!position) return fallback("error")
			const point = gpsPoint(position)
			if (!DEMO) point.address = await reverseGeocode(point.latitude, point.longitude)
			if (token !== generation.current) return null
			setLocation(point)
			setStatus("ready")
			if (follow && DEMO) {
				void Location.watchPositionAsync({ ...options, distanceInterval: 15, timeInterval: 5000 }, next => {
					if (token === generation.current) setLocation(gpsPoint(next))
				}).then(subscription => {
					if (token === generation.current) watch.current = subscription
					else subscription.remove()
				}).catch(() => {
					if (token === generation.current) setError("Canlı konum güncellenemiyor.")
				})
			}
			return point
		} catch {
			return fallback("error")
		} finally {
			clearTimeout(timer)
		}
	}, [follow, stop])

	useFocusEffect(useCallback(() => {
		if (!follow) return
		void requestLocation()
		return stop
	}, [follow, requestLocation, stop]))

	function chooseLocation() {
		if (!DEMO) return void requestLocation()
		Alert.alert("Harita konumu", "Yolculuğun başlangıç noktasını seç.", [
			{ text: "GPS konumum", onPress: () => void requestLocation(true) },
			{ text: "Edirne Merkez", onPress: () => { useEdirne = true; void requestLocation() } },
			{ text: "Vazgeç", style: "cancel" }
		])
	}

	return { status, location, error, requestLocation, chooseLocation }
}

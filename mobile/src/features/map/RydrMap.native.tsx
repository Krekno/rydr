import { colors, radius, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import {
	Camera,
	GeoJSONSource,
	Layer,
	Map,
	Marker,
	type CameraRef,
	type LngLatBounds
} from "@maplibre/maplibre-react-native"
import { useEffect, useMemo, useRef, useState } from "react"
import {
	ActivityIndicator,
	StyleSheet,
	Text,
	View
} from "react-native"
import { MAP_STYLE_URL } from "@/lib/config"
import {
	boundsForPoints,
	cleanRouteCoordinates,
	routeFeature,
	toLngLat
} from "./geo"
import type { MapPoint, RydrMapProps } from "./RydrMap.types"

const INITIAL_VIEW = {
	center: [28.9784, 41.0082] as [number, number],
	zoom: 11
}

const FIT_PADDING = { top: 40, right: 40, bottom: 52, left: 40 }

function MapMarker({
	id,
	point,
	kind
}: {
	id: string
	point: MapPoint
	kind: "pickup" | "destination" | "driver"
}) {
	return (
		<Marker id={id} lngLat={toLngLat(point)} anchor="center">
			<View pointerEvents="none" style={styles.markerWrap}>
				{kind === "pickup" ? (
					<View style={[styles.marker, styles.pickupMarker]}>
						<View style={styles.pickupDot} />
					</View>
				) : null}
				{kind === "destination" ? (
					<View style={[styles.marker, styles.destinationMarker]}>
						<Ionicons name="flag" size={15} color={colors.primaryText} />
					</View>
				) : null}
				{kind === "driver" ? (
					<View style={[styles.marker, styles.driverMarker]}>
						<Ionicons name="car" size={17} color={colors.primaryText} />
					</View>
				) : null}
			</View>
		</Marker>
	)
}

export function RydrMap({
	pickup,
	destination,
	driver,
	routeCoordinates,
	interactive = true,
	onMapPress,
	fitPadding = FIT_PADDING,
	attributionPosition,
	style
}: RydrMapProps) {
	const [isReady, setIsReady] = useState(false)
	const [styleFailed, setStyleFailed] = useState(false)
	const cameraRef = useRef<CameraRef>(null)
	const lastBoundsKeyRef = useRef<string | null>(null)

	const cleanedRoute = useMemo(
		() => cleanRouteCoordinates(routeCoordinates),
		[routeCoordinates]
	)
	const feature = useMemo(() => routeFeature(cleanedRoute), [cleanedRoute])
	const pickupLatitude = pickup?.latitude
	const pickupLongitude = pickup?.longitude
	const destinationLatitude = destination?.latitude
	const destinationLongitude = destination?.longitude
	const driverLatitude = driver?.latitude
	const driverLongitude = driver?.longitude

	useEffect(() => {
		if (!isReady) {
			lastBoundsKeyRef.current = null
			return
		}

		const points: MapPoint[] = []
		if (pickupLatitude !== undefined && pickupLongitude !== undefined) {
			points.push({ latitude: pickupLatitude, longitude: pickupLongitude })
		}
		if (
			destinationLatitude !== undefined &&
			destinationLongitude !== undefined
		) {
			points.push({
				latitude: destinationLatitude,
				longitude: destinationLongitude
			})
		}

		let bounds = boundsForPoints(points, cleanedRoute)
		if (!bounds && driverLatitude !== undefined && driverLongitude !== undefined) {
			bounds = boundsForPoints([
				{ latitude: driverLatitude, longitude: driverLongitude }
			])
		}

		if (!bounds) {
			return
		}

		const boundsKey = `${bounds.join(",")}:${fitPadding.top},${fitPadding.right},${fitPadding.bottom},${fitPadding.left}`
		if (lastBoundsKeyRef.current === boundsKey) {
			return
		}

		lastBoundsKeyRef.current = boundsKey
		cameraRef.current?.fitBounds(bounds as LngLatBounds, {
			padding: fitPadding,
			duration: 450
		})
	}, [
		cleanedRoute,
		destinationLatitude,
		destinationLongitude,
		driverLatitude,
		driverLongitude,
		fitPadding,
		isReady,
		pickupLatitude,
		pickupLongitude
	])

	return (
		<View style={[styles.container, style]}>
			<Map
				mapStyle={MAP_STYLE_URL}
				style={styles.map}
				logo={false}
				attribution
				attributionPosition={attributionPosition}
				tintColor={colors.text}
				compass={false}
				scaleBar={false}
				touchRotate={false}
				touchPitch={false}
				dragPan={interactive}
				touchZoom={interactive}
				doubleTapZoom={interactive}
				doubleTapHoldZoom={interactive}
				onDidFinishLoadingMap={() => {
					setStyleFailed(false)
					setIsReady(true)
				}}
				onDidFailLoadingMap={() => {
					setStyleFailed(true)
				}}
				onPress={
					onMapPress
						? (event) => {
								const [longitude, latitude] = event.nativeEvent.lngLat
								onMapPress({ latitude, longitude })
							}
						: undefined
				}
			>
				<Camera
					ref={cameraRef}
					initialViewState={INITIAL_VIEW}
					minZoom={3}
					maxZoom={19}
				/>

				{feature ? (
					<GeoJSONSource id="trip-route-source" data={feature}>
						<Layer
							id="trip-route-casing"
							type="line"
							paint={{
								"line-color": colors.surface,
								"line-width": 8,
								"line-opacity": 0.9
							}}
							layout={{
								"line-cap": "round",
								"line-join": "round"
							}}
						/>
						<Layer
							id="trip-route-line"
							type="line"
							paint={{
								"line-color": colors.text,
								"line-width": 4,
								"line-opacity": 0.95
							}}
							layout={{
								"line-cap": "round",
								"line-join": "round"
							}}
						/>
					</GeoJSONSource>
				) : null}

				{pickup ? <MapMarker id="pickup-marker" point={pickup} kind="pickup" /> : null}
				{destination ? (
					<MapMarker id="destination-marker" point={destination} kind="destination" />
				) : null}
				{driver ? <MapMarker id="driver-marker" point={driver} kind="driver" /> : null}
			</Map>

			{!isReady && !styleFailed ? (
				<View style={styles.overlay} pointerEvents="none">
					<ActivityIndicator color={colors.text} />
					<Text style={styles.overlayText}>Loading map…</Text>
				</View>
			) : null}
			{styleFailed ? (
				<View style={styles.overlay} pointerEvents="none">
					<Text style={styles.overlayTitle}>Map unavailable</Text>
					<Text style={styles.overlayText}>
						The map style could not be loaded. Search and coordinates still work.
					</Text>
				</View>
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		overflow: "hidden",
		borderRadius: radius.xl,
		borderWidth: 1,
		borderColor: colors.border,
		backgroundColor: colors.surfaceMuted
	},
	map: {
		position: "absolute",
		top: 0,
		right: 0,
		bottom: 0,
		left: 0
	},
	markerWrap: {
		alignItems: "center",
		justifyContent: "center"
	},
	marker: {
		alignItems: "center",
		justifyContent: "center",
		shadowColor: "#000000",
		shadowOpacity: 0.18,
		shadowRadius: 4,
		shadowOffset: { width: 0, height: 2 },
		elevation: 4
	},
	pickupMarker: {
		width: 28,
		height: 28,
		borderRadius: 14,
		borderWidth: 2,
		borderColor: colors.text,
		backgroundColor: colors.surface
	},
	pickupDot: {
		width: 8,
		height: 8,
		borderRadius: 4,
		backgroundColor: colors.text
	},
	destinationMarker: {
		width: 34,
		height: 34,
		borderRadius: 17,
		borderWidth: 2,
		borderColor: colors.surface,
		backgroundColor: colors.text
	},
	driverMarker: {
		width: 40,
		height: 40,
		borderRadius: 20,
		borderWidth: 3,
		borderColor: colors.surface,
		backgroundColor: colors.text
	},
	overlay: {
		position: "absolute",
		top: 0,
		right: 0,
		bottom: 0,
		left: 0,
		alignItems: "center",
		justifyContent: "center",
		gap: spacing.xs,
		paddingHorizontal: spacing.xxl,
		backgroundColor: "rgba(246, 246, 243, 0.82)"
	},
	overlayTitle: {
		fontSize: typography.body,
		fontWeight: "700",
		color: colors.text
	},
	overlayText: {
		fontSize: typography.label,
		lineHeight: 19,
		color: colors.muted,
		textAlign: "center"
	}
})

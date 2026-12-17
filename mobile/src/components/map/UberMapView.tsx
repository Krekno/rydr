import { origin } from "@/lib/demo"
import { colors, radius, shadows, spacing } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { useMemo, useRef, useState } from "react"
import {
	type GestureResponderEvent,
	Image,
	type LayoutChangeEvent,
	Pressable,
	StyleSheet,
	Text,
	View,
	type StyleProp,
	type ViewStyle
} from "react-native"

export interface MapCoordinate {
	latitude: number
	longitude: number
	label?: string
}

export interface MapDriverMarker {
	driverId: string
	latitude: number
	longitude: number
	bearing?: number | null
}

export interface UberMapViewProps {
	onDestination?: (point: MapCoordinate) => void
	scooter?: boolean
	center?: { latitude: number; longitude: number } | null
	userLocation?: { latitude: number; longitude: number } | null
	pickup?: MapCoordinate | null
	destination?: MapCoordinate | null
	driverLocation?: {
		latitude: number
		longitude: number
		bearing?: number | null
		etaText?: string | null
	} | null
	nearbyDrivers?: MapDriverMarker[]
	routeCoordinates?: [number, number][] | null
	showOnlineRadar?: boolean
	interactive?: boolean
	showControls?: boolean
	bottomInset?: number
	topInset?: number
	style?: StyleProp<ViewStyle>
}

const DEFAULT_CENTER = origin
const TILE_SIZE = 256
const MIN_ZOOM = 11
const MAX_ZOOM = 17

function clampLat(lat: number): number {
	return Math.max(-85.0511, Math.min(85.0511, lat))
}

function latLonToWorld(lat: number, lon: number, zoom: number): { x: number; y: number } {
	const worldSize = TILE_SIZE * 2 ** zoom
	const safeLat = clampLat(lat)
	const sinLat = Math.sin((safeLat * Math.PI) / 180)
	const x = ((lon + 180) / 360) * worldSize
	const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * worldSize
	return { x, y }
}

function worldToLatLon(x: number, y: number, zoom: number): { latitude: number; longitude: number } {
	const worldSize = TILE_SIZE * 2 ** zoom
	const longitude = (x / worldSize) * 360 - 180
	const n = Math.PI - (2 * Math.PI * y) / worldSize
	const latitude = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
	return { latitude: clampLat(latitude), longitude }
}

function computeFittedViewport(
	points: { latitude: number; longitude: number }[],
	width: number,
	height: number,
	topInset: number,
	bottomInset: number
): { center: { latitude: number; longitude: number }; zoom: number } | null {
	if (points.length === 0) {
		return null
	}

	if (points.length === 1) {
		return { center: points[0], zoom: 15 }
	}

	let minLat = points[0].latitude
	let maxLat = points[0].latitude
	let minLon = points[0].longitude
	let maxLon = points[0].longitude

	for (const p of points) {
		minLat = Math.min(minLat, p.latitude)
		maxLat = Math.max(maxLat, p.latitude)
		minLon = Math.min(minLon, p.longitude)
		maxLon = Math.max(maxLon, p.longitude)
	}

	const center = {
		latitude: (minLat + maxLat) / 2,
		longitude: (minLon + maxLon) / 2
	}

	const usableWidth = Math.max(120, width - 88)
	const usableHeight = Math.max(120, height - topInset - bottomInset - 88)

	for (let z = 16; z >= MIN_ZOOM; z -= 1) {
		const sw = latLonToWorld(minLat, minLon, z)
		const ne = latLonToWorld(maxLat, maxLon, z)
		const spanX = Math.abs(ne.x - sw.x)
		const spanY = Math.abs(sw.y - ne.y)
		if (spanX <= usableWidth && spanY <= usableHeight) {
			return { center, zoom: z }
		}
	}

	return { center, zoom: MIN_ZOOM }
}

function samplePolyline(points: { x: number; y: number }[], maxSegments = 80): { x: number; y: number }[] {
	if (points.length <= maxSegments + 1) {
		return points
	}

	const step = Math.ceil(points.length / maxSegments)
	const sampled: { x: number; y: number }[] = []
	for (let i = 0; i < points.length; i += step) {
		sampled.push(points[i])
	}
	const last = points[points.length - 1]
	if (sampled[sampled.length - 1] !== last) {
		sampled.push(last)
	}
	return sampled
}

export function UberMapView({
	center,
	userLocation,
	pickup,
	destination,
	driverLocation,
	nearbyDrivers = [],
	routeCoordinates,
	showOnlineRadar = false,
	interactive = true,
	showControls = true,
	bottomInset = 0,
	topInset = 0,
	style
}: UberMapViewProps) {
	const [layout, setLayout] = useState({ width: 390, height: 640 })
	const [zoom, setZoom] = useState(14)
	const routeKey = `${pickup?.latitude ?? ""},${pickup?.longitude ?? ""},${destination?.latitude ?? ""},${destination?.longitude ?? ""}`
	const [manualState, setManualState] = useState<{
		key: string
		center: { latitude: number; longitude: number }
	} | null>(null)
	const touchStartRef = useRef<{
		x: number
		y: number
		worldX: number
		worldY: number
	} | null>(null)

	const manualCenter = manualState?.key === routeKey ? manualState.center : null

	const fittedViewport = useMemo(() => {
		const fitPoints: { latitude: number; longitude: number }[] = []
		if (pickup) {
			fitPoints.push(pickup)
		}
		if (destination) {
			fitPoints.push(destination)
		}
		if (driverLocation) {
			fitPoints.push(driverLocation)
		}
		if (routeCoordinates && routeCoordinates.length > 0) {
			const step = Math.max(1, Math.floor(routeCoordinates.length / 12))
			for (let i = 0; i < routeCoordinates.length; i += step) {
				const [lon, lat] = routeCoordinates[i]
				fitPoints.push({ latitude: lat, longitude: lon })
			}
		}

		if (fitPoints.length >= 2) {
			return computeFittedViewport(
				fitPoints,
				layout.width,
				layout.height,
				topInset,
				bottomInset
			)
		}
		return null
	}, [pickup, destination, driverLocation, routeCoordinates, layout.width, layout.height, topInset, bottomInset])

	const targetCenter =
		manualCenter ??
		fittedViewport?.center ??
		center ??
		pickup ??
		userLocation ??
		driverLocation ??
		DEFAULT_CENTER

	const activeZoom = manualCenter ? zoom : (fittedViewport?.zoom ?? zoom)

	// Shift projection anchor so markers visually center above the bottom sheet.
	const anchorYOffset = (topInset - bottomInset) * 0.42
	const centerWorld = useMemo(
		() => latLonToWorld(targetCenter.latitude, targetCenter.longitude, activeZoom),
		[targetCenter.latitude, targetCenter.longitude, activeZoom]
	)

	function handleTouchStart(event: GestureResponderEvent) {
		if (!interactive) {
			return
		}
		touchStartRef.current = {
			x: event.nativeEvent.pageX,
			y: event.nativeEvent.pageY,
			worldX: centerWorld.x,
			worldY: centerWorld.y
		}
	}

	function handleMoveShouldSetResponder(event: GestureResponderEvent): boolean {
		if (!interactive || !touchStartRef.current) {
			return false
		}
		return (
			Math.abs(event.nativeEvent.pageX - touchStartRef.current.x) > 5 ||
			Math.abs(event.nativeEvent.pageY - touchStartRef.current.y) > 5
		)
	}

	function handleResponderMove(event: GestureResponderEvent) {
		if (!touchStartRef.current) {
			return
		}
		const dx = event.nativeEvent.pageX - touchStartRef.current.x
		const dy = event.nativeEvent.pageY - touchStartRef.current.y
		setManualState({
			key: routeKey,
			center: worldToLatLon(
				touchStartRef.current.worldX - dx,
				touchStartRef.current.worldY - dy,
				activeZoom
			)
		})
	}

	function handleResponderRelease() {
		touchStartRef.current = null
	}

	function handleLayout(event: LayoutChangeEvent) {
		const { width, height } = event.nativeEvent.layout
		if (width > 0 && height > 0) {
			setLayout({ width, height })
		}
	}

	function project(lat: number, lon: number): { x: number; y: number } {
		const pt = latLonToWorld(lat, lon, activeZoom)
		return {
			x: layout.width / 2 + (pt.x - centerWorld.x),
			y: layout.height / 2 + anchorYOffset + (pt.y - centerWorld.y)
		}
	}

	const tiles = useMemo(() => {
		const maxTile = 2 ** activeZoom
		const minScreenX = centerWorld.x - layout.width / 2
		const maxScreenX = centerWorld.x + layout.width / 2
		const minScreenY = centerWorld.y - layout.height / 2 - anchorYOffset
		const maxScreenY = centerWorld.y + layout.height / 2 - anchorYOffset

		const startTileX = Math.floor(minScreenX / TILE_SIZE)
		const endTileX = Math.floor(maxScreenX / TILE_SIZE)
		const startTileY = Math.max(0, Math.floor(minScreenY / TILE_SIZE))
		const endTileY = Math.min(maxTile - 1, Math.floor(maxScreenY / TILE_SIZE))

		const list: { key: string; url: string; left: number; top: number }[] = []
		const subdomains = ["a", "b", "c", "d"]

		for (let ty = startTileY; ty <= endTileY; ty += 1) {
			for (let tx = startTileX; tx <= endTileX; tx += 1) {
				const wrappedX = ((tx % maxTile) + maxTile) % maxTile
				const sub = subdomains[Math.abs(tx + ty) % subdomains.length]
				list.push({
					key: `${activeZoom}-${tx}-${ty}`,
					url: `https://${sub}.basemaps.cartocdn.com/light_all/${activeZoom}/${wrappedX}/${ty}.png`,
					left: layout.width / 2 + (tx * TILE_SIZE - centerWorld.x),
					top: layout.height / 2 + anchorYOffset + (ty * TILE_SIZE - centerWorld.y)
				})
			}
		}

		return list
	}, [activeZoom, centerWorld.x, centerWorld.y, layout.width, layout.height, anchorYOffset])

	const routeSegments = useMemo(() => {
		const toScreen = (lat: number, lon: number) => {
			const pt = latLonToWorld(lat, lon, activeZoom)
			return {
				x: layout.width / 2 + (pt.x - centerWorld.x),
				y: layout.height / 2 + anchorYOffset + (pt.y - centerWorld.y)
			}
		}

		const rawPoints: { x: number; y: number }[] =
			routeCoordinates && routeCoordinates.length >= 2
				? routeCoordinates.map(([lon, lat]) => toScreen(lat, lon))
				: pickup && destination
					? [
							toScreen(pickup.latitude, pickup.longitude),
							toScreen(destination.latitude, destination.longitude)
						]
					: []

		if (rawPoints.length < 2) {
			return []
		}

		const pts = samplePolyline(rawPoints)
		const segments: {
			key: string
			cx: number
			cy: number
			length: number
			angle: number
		}[] = []

		for (let i = 0; i < pts.length - 1; i += 1) {
			const a = pts[i]
			const b = pts[i + 1]
			const dx = b.x - a.x
			const dy = b.y - a.y
			const length = Math.hypot(dx, dy)
			if (length < 1) {
				continue
			}
			segments.push({
				key: `seg-${i}`,
				cx: (a.x + b.x) / 2,
				cy: (a.y + b.y) / 2,
				length,
				angle: Math.atan2(dy, dx)
			})
		}

		return segments
	}, [
		routeCoordinates,
		pickup,
		destination,
		activeZoom,
		centerWorld.x,
		centerWorld.y,
		layout.width,
		layout.height,
		anchorYOffset
	])

	const userPoint = userLocation
		? project(userLocation.latitude, userLocation.longitude)
		: null
	const pickupPoint = pickup ? project(pickup.latitude, pickup.longitude) : null
	const destinationPoint = destination
		? project(destination.latitude, destination.longitude)
		: null
	const driverPoint = driverLocation
		? project(driverLocation.latitude, driverLocation.longitude)
		: null

	function recenter() {
		setManualState(null)
		setZoom(fittedViewport?.zoom ?? 15)
	}

	return (
		<View
			style={[styles.container, style]}
			onLayout={handleLayout}
			onTouchStart={handleTouchStart}
			onMoveShouldSetResponder={handleMoveShouldSetResponder}
			onResponderMove={handleResponderMove}
			onResponderRelease={handleResponderRelease}
			onResponderTerminate={handleResponderRelease}
		>
			{/* Stylized Uber street grid fallback */}
			<View style={styles.vectorBackdrop} pointerEvents="none">
				<View style={[styles.gridRoadH, { top: "24%" }]} />
				<View style={[styles.gridRoadH, { top: "52%" }]} />
				<View style={[styles.gridRoadH, { top: "77%" }]} />
				<View style={[styles.gridRoadV, { left: "26%" }]} />
				<View style={[styles.gridRoadV, { left: "62%" }]} />
				<View style={[styles.gridPark, { top: "30%", left: "32%", width: 96, height: 74 }]} />
			</View>

			{/* CartoDB Light street tiles */}
			<View style={StyleSheet.absoluteFill} pointerEvents="none">
				{tiles.map((tile) => (
					<Image
						key={tile.key}
						source={{ uri: tile.url }}
						style={[styles.tile, { left: tile.left, top: tile.top }]}
						fadeDuration={150}
					/>
				))}
			</View>

			{/* Online driver radar */}
			{showOnlineRadar ? (
				<View
					style={[
						styles.radarWrapper,
						{
							left: layout.width / 2 - 110,
							top: layout.height / 2 + anchorYOffset - 110
						}
					]}
					pointerEvents="none"
				>
					<View style={styles.radarOuter} />
					<View style={styles.radarInner} />
				</View>
			) : null}

			{/* OSRM Route Polyline */}
			<View style={StyleSheet.absoluteFill} pointerEvents="none">
				{routeSegments.map((seg) => (
					<View
						key={seg.key}
						style={[
							styles.routeCasing,
							{
								width: seg.length + 7,
								left: seg.cx - (seg.length + 7) / 2,
								top: seg.cy - 3.5,
								transform: [{ rotate: `${seg.angle}rad` }]
							}
						]}
					/>
				))}
				{routeSegments.map((seg) => (
					<View
						key={`${seg.key}-core`}
						style={[
							styles.routeCore,
							{
								width: seg.length + 4,
								left: seg.cx - (seg.length + 4) / 2,
								top: seg.cy - 2,
								transform: [{ rotate: `${seg.angle}rad` }]
							}
						]}
					/>
				))}
			</View>

			{/* Nearby drivers */}
			{nearbyDrivers.map((drv) => {
				const pt = project(drv.latitude, drv.longitude)
				const rot = drv.bearing ?? 0
				return (
					<View
						key={drv.driverId}
						pointerEvents="none"
						style={[
							styles.nearbyCarWrap,
							{
								left: pt.x - 15,
								top: pt.y - 15,
								transform: [{ rotate: `${rot}deg` }]
							}
						]}
					>
						<View style={styles.nearbyCarBadge}>
							<Ionicons name="car" size={15} color={colors.text} />
						</View>
					</View>
				)
			})}

			{/* User current position dot */}
			{userPoint ? (
				<View
					pointerEvents="none"
					style={[styles.userDotWrap, { left: userPoint.x - 20, top: userPoint.y - 20 }]}
				>
					<View style={styles.userDotHalo} />
					<View style={styles.userDotCore} />
				</View>
			) : null}

			{/* Pickup Marker (Uber Circle Pin) */}
			{pickupPoint ? (
				<View
					pointerEvents="none"
					style={[styles.markerAnchor, { left: pickupPoint.x, top: pickupPoint.y }]}
				>
					{pickup?.label ? (
						<View style={styles.pinLabelPill}>
							<View style={styles.pinLabelDot} />
							<Text style={styles.pinLabelText} numberOfLines={1}>
								{pickup.label}
							</Text>
						</View>
					) : null}
					<View style={styles.pickupPinOuter}>
						<View style={styles.pickupPinInner} />
					</View>
				</View>
			) : null}

			{/* Destination Marker (Uber Square Pin) */}
			{destinationPoint ? (
				<View
					pointerEvents="none"
					style={[
						styles.markerAnchor,
						{ left: destinationPoint.x, top: destinationPoint.y }
					]}
				>
					{destination?.label ? (
						<View style={[styles.pinLabelPill, styles.pinLabelDark]}>
							<View style={styles.pinLabelSquare} />
							<Text style={[styles.pinLabelText, styles.pinLabelTextLight]} numberOfLines={1}>
								{destination.label}
							</Text>
						</View>
					) : null}
					<View style={styles.destPinOuter}>
						<View style={styles.destPinInner} />
					</View>
				</View>
			) : null}

			{/* Live Assigned Driver Marker */}
			{driverPoint ? (
				<View
					pointerEvents="none"
					style={[styles.markerAnchor, { left: driverPoint.x, top: driverPoint.y }]}
				>
					{driverLocation?.etaText ? (
						<View style={styles.driverEtaPill}>
							<Text style={styles.driverEtaText}>{driverLocation.etaText}</Text>
						</View>
					) : null}
					<View
						style={[
							styles.activeCarBadge,
							{ transform: [{ rotate: `${driverLocation?.bearing ?? 0}deg` }] }
						]}
					>
						<Ionicons name="car" size={18} color={colors.primaryText} />
					</View>
				</View>
			) : null}

			{/* Map Controls */}
			{interactive && showControls ? (
				<View style={[styles.controls, { bottom: Math.max(16, bottomInset + 14) }]}>
					<Pressable
						accessibilityRole="button"
						accessibilityLabel="Yakınlaştır"
						style={({ pressed }) => [styles.controlButton, pressed && styles.pressed]}
						onPress={() => {
							setManualState({ key: routeKey, center: targetCenter })
							setZoom((z) => Math.min(MAX_ZOOM, z + 1))
						}}
					>
						<Ionicons name="add" size={20} color={colors.text} />
					</Pressable>
					<Pressable
						accessibilityRole="button"
						accessibilityLabel="Uzaklaştır"
						style={({ pressed }) => [styles.controlButton, pressed && styles.pressed]}
						onPress={() => {
							setManualState({ key: routeKey, center: targetCenter })
							setZoom((z) => Math.max(MIN_ZOOM, z - 1))
						}}
					>
						<Ionicons name="remove" size={20} color={colors.text} />
					</Pressable>
					<Pressable
						accessibilityRole="button"
						accessibilityLabel="Haritayı ortala"
						style={({ pressed }) => [styles.controlButton, pressed && styles.pressed]}
						onPress={recenter}
					>
						<Ionicons name="locate" size={19} color={colors.text} />
					</Pressable>
				</View>
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: colors.mapCanvas,
		overflow: "hidden"
	},
	vectorBackdrop: {
		position: "absolute",
		top: 0,
		right: 0,
		bottom: 0,
		left: 0,
		backgroundColor: colors.mapCanvas
	},
	gridRoadH: {
		position: "absolute",
		left: 0,
		right: 0,
		height: 12,
		backgroundColor: colors.mapRoad,
		opacity: 0.7
	},
	gridRoadV: {
		position: "absolute",
		top: 0,
		bottom: 0,
		width: 12,
		backgroundColor: colors.mapRoad,
		opacity: 0.7
	},
	gridPark: {
		position: "absolute",
		borderRadius: 12,
		backgroundColor: "#DCE8DF",
		opacity: 0.7
	},
	tile: {
		position: "absolute",
		width: TILE_SIZE,
		height: TILE_SIZE
	},
	radarWrapper: {
		position: "absolute",
		width: 220,
		height: 220,
		alignItems: "center",
		justifyContent: "center"
	},
	radarOuter: {
		position: "absolute",
		width: 200,
		height: 200,
		borderRadius: 100,
		backgroundColor: "rgba(39, 110, 241, 0.10)",
		borderWidth: 1,
		borderColor: "rgba(39, 110, 241, 0.25)"
	},
	radarInner: {
		width: 112,
		height: 112,
		borderRadius: 56,
		backgroundColor: "rgba(39, 110, 241, 0.16)"
	},
	routeCasing: {
		position: "absolute",
		height: 7,
		borderRadius: 4,
		backgroundColor: "#FFFFFF"
	},
	routeCore: {
		position: "absolute",
		height: 4,
		borderRadius: 2,
		backgroundColor: colors.primary
	},
	nearbyCarWrap: {
		position: "absolute",
		width: 30,
		height: 30,
		alignItems: "center",
		justifyContent: "center"
	},
	nearbyCarBadge: {
		width: 28,
		height: 28,
		borderRadius: 14,
		backgroundColor: colors.surface,
		borderWidth: 1,
		borderColor: colors.border,
		alignItems: "center",
		justifyContent: "center",
		...shadows.subtle
	},
	userDotWrap: {
		position: "absolute",
		width: 40,
		height: 40,
		alignItems: "center",
		justifyContent: "center"
	},
	userDotHalo: {
		position: "absolute",
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: "rgba(39, 110, 241, 0.22)"
	},
	userDotCore: {
		width: 16,
		height: 16,
		borderRadius: 8,
		backgroundColor: colors.accentBlue,
		borderWidth: 3,
		borderColor: colors.surface,
		...shadows.subtle
	},
	markerAnchor: {
		position: "absolute",
		alignItems: "center",
		justifyContent: "center",
		transform: [{ translateX: -12 }, { translateY: -12 }]
	},
	pickupPinOuter: {
		width: 24,
		height: 24,
		borderRadius: 12,
		backgroundColor: colors.primary,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 3,
		borderColor: colors.surface,
		...shadows.floating
	},
	pickupPinInner: {
		width: 6,
		height: 6,
		borderRadius: 3,
		backgroundColor: colors.surface
	},
	destPinOuter: {
		width: 24,
		height: 24,
		borderRadius: 4,
		backgroundColor: colors.primary,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 3,
		borderColor: colors.surface,
		...shadows.floating
	},
	destPinInner: {
		width: 6,
		height: 6,
		borderRadius: 1,
		backgroundColor: colors.surface
	},
	pinLabelPill: {
		position: "absolute",
		bottom: 30,
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		maxWidth: 180,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: radius.sm,
		backgroundColor: colors.surface,
		borderWidth: 1,
		borderColor: colors.border,
		...shadows.floating
	},
	pinLabelDark: {
		backgroundColor: colors.primary,
		borderColor: colors.primary
	},
	pinLabelDot: {
		width: 6,
		height: 6,
		borderRadius: 3,
		backgroundColor: colors.primary
	},
	pinLabelSquare: {
		width: 6,
		height: 6,
		backgroundColor: colors.surface
	},
	pinLabelText: {
		fontSize: 12,
		fontWeight: "700",
		color: colors.text
	},
	pinLabelTextLight: {
		color: colors.primaryText
	},
	activeCarBadge: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: colors.primary,
		borderWidth: 3,
		borderColor: colors.surface,
		alignItems: "center",
		justifyContent: "center",
		...shadows.floating
	},
	driverEtaPill: {
		position: "absolute",
		bottom: 42,
		paddingHorizontal: 10,
		paddingVertical: 4,
		borderRadius: radius.pill,
		backgroundColor: colors.accentBlue,
		...shadows.floating
	},
	driverEtaText: {
		fontSize: 11,
		fontWeight: "700",
		color: colors.primaryText
	},
	controls: {
		position: "absolute",
		right: spacing.lg,
		gap: spacing.xs
	},
	controlButton: {
		width: 42,
		height: 42,
		borderRadius: 21,
		backgroundColor: colors.surface,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 1,
		borderColor: colors.border,
		...shadows.floating
	},
	pressed: {
		opacity: 0.72
	}
})


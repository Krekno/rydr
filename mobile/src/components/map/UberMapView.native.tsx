import { driverFor } from "@/lib/fleet"
import { origin } from "@/lib/demo"
import { colors, shadows } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { useEffect, useRef, useState } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import MapView, { Circle, Marker, Polyline } from "react-native-maps"
import type { UberMapViewProps } from "./UberMapView"

const defaultCenter = origin

export function UberMapView({
	onDestination, scooter, center, userLocation, pickup, destination, driverLocation, nearbyDrivers = [],
	routeCoordinates, showOnlineRadar, interactive = true, showControls = true,
	topInset = 0, bottomInset = 0, style
}: UberMapViewProps) {
	const map = useRef<MapView>(null)
	const [height, setHeight] = useState(0)
	const [ready, setReady] = useState(false)
	const focus = pickup ?? center ?? userLocation ?? defaultCenter
	const end = destination ?? focus
	const latitude = (focus.latitude + end.latitude) / 2
	const longitude = (focus.longitude + end.longitude) / 2
	const span = Math.max(0.014, Math.abs(focus.latitude - end.latitude) * 1.8,
		Math.abs(focus.longitude - end.longitude) * 1.6)
	const bottom = Math.min(bottomInset, Math.max(0, height - topInset - 150))
	const region = { latitude, longitude, latitudeDelta: span, longitudeDelta: span }
	const route = routeCoordinates?.map(([longitude, latitude]) => ({ latitude, longitude }))
		?? (pickup && destination ? [pickup, destination] : [])

	useEffect(() => {
		if (ready && height) {
			map.current?.animateToRegion({ latitude, longitude, latitudeDelta: span, longitudeDelta: span }, 300)
		}
	}, [ready, height, latitude, longitude, span])

	return (
		<View style={[styles.container, style]} onLayout={e => setHeight(e.nativeEvent.layout.height)}>
			<MapView
				ref={map}
				style={StyleSheet.absoluteFill}
				initialRegion={region}
				onMapReady={() => setReady(true)}
				onLongPress={onDestination ? event => onDestination(event.nativeEvent.coordinate) : undefined}
				mapPadding={{ top: topInset, bottom, left: 12, right: 12 }}
				scrollEnabled={interactive}
				zoomEnabled={interactive}
				rotateEnabled={false}
				pitchEnabled={false}
				toolbarEnabled={false}
				zoomControlEnabled={false}
				userInterfaceStyle="light"
			>
				{showOnlineRadar && <Circle center={focus} radius={480}
					fillColor="rgba(15,94,210,0.12)" strokeColor={colors.accentBlue} strokeWidth={1} />}
				{route.length > 1 && <Polyline coordinates={route} strokeColor={colors.accentBlue} strokeWidth={5} />}
				{!pickup && userLocation && <Marker coordinate={userLocation} title="Konumum" anchor={{ x: 0.5, y: 0.5 }}>
					<View style={styles.dot} />
				</Marker>}
				{pickup && <Marker coordinate={pickup} title={pickup.label ?? "Alış"} pinColor={colors.accentBlue} />}
				{destination && <Marker coordinate={destination} title={destination.label ?? "Varış"} pinColor={colors.primary} />}
				{nearbyDrivers.map(car => (
					<Marker key={car.driverId} coordinate={car} title={driverFor(car.driverId)?.vehicle.model ?? "Yakındaki araç"} anchor={{ x: 0.5, y: 0.5 }}>
						<View style={styles.car}><Ionicons name={driverFor(car.driverId)?.category === 2 ? "bicycle" : "car-sport"} size={20} color={colors.text} /></View>
					</Marker>
				))}
				{driverLocation && <Marker coordinate={driverLocation} title="Sürücün" anchor={{ x: 0.5, y: 0.5 }}>
					<View style={[styles.car, styles.driver]}><Ionicons name={scooter ? "bicycle" : "car"} size={22} color="white" /></View>
				</Marker>}
			</MapView>
			{showControls && interactive && <Pressable
				accessibilityRole="button" accessibilityLabel="Haritayı ortala"
				style={[styles.locate, { top: topInset + 14 }]}
				onPress={() => map.current?.animateToRegion(region, 350)}
			>
				<Ionicons name="locate" size={24} color={colors.accentBlue} />
			</Pressable>}
		</View>
	)
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: colors.mapCanvas },
	dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 4, borderColor: "white", backgroundColor: colors.accentBlue },
	car: { width: 34, height: 34, borderRadius: 17, backgroundColor: "white", borderWidth: 1,
		borderColor: colors.border, alignItems: "center", justifyContent: "center" },
	driver: { backgroundColor: colors.primary, borderColor: "white" },
	locate: { position: "absolute", right: 16, width: 44, height: 44, borderRadius: 22,
		backgroundColor: "white", justifyContent: "center", alignItems: "center", ...shadows.floating }
})

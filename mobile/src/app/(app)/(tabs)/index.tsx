import DriverDashboard from "@/features/driver/DriverDashboard"
import { DEMO, placeName } from "@/lib/demo"
import { UberMapView } from "@/components/map/UberMapView"
import { BottomSheet } from "@/components/ui/BottomSheet"
import { Button } from "@/components/ui/Button"
import { ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useSession } from "@/contexts/SessionContext"
import { getNearbyDrivers } from "@/features/location/api"
import { useCurrentLocation } from "@/features/location/useCurrentLocation"
import { useActiveTrip, useTripHistory } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { colors, radius, shadows, spacing } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { useQuery } from "@tanstack/react-query"
import { router, useFocusEffect } from "expo-router"
import { useCallback } from "react"
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

export default function HomeScreen() {
	const { isDriver } = useSession()
	return isDriver ? <DriverDashboard /> : <RideScreen />
}

function RideScreen() {
	const insets = useSafeAreaInsets()
	const { user } = useSession()
	const activeTripQuery = useActiveTrip()
	const historyQuery = useTripHistory(0, 3)
	const currentLocation = useCurrentLocation(true)
	const refetchActiveTrip = activeTripQuery.refetch

	useFocusEffect(
		useCallback(() => {
			void refetchActiveTrip()
		}, [refetchActiveTrip])
	)

	const nearbyDriversQuery = useQuery({
		queryKey: [
			"location",
			"nearby",
			currentLocation.location?.latitude,
			currentLocation.location?.longitude
		],
		queryFn: () =>
			getNearbyDrivers(
				currentLocation.location!.latitude,
				currentLocation.location!.longitude,
				5,
				14
			),
		enabled: Boolean(currentLocation.location),
		refetchInterval: 15_000,
		retry: 0
	})

	const trip = activeTripQuery.data ?? null
	const recentTrips = historyQuery.data?.content ?? []

	const mapCenter = trip
		? { latitude: trip.pickupLatitude, longitude: trip.pickupLongitude }
		: currentLocation.location
			? {
					latitude: currentLocation.location.latitude,
					longitude: currentLocation.location.longitude
				}
			: null

	return (
		<View style={styles.root}>
			<UberMapView
				center={mapCenter}
				onDestination={DEMO && !trip ? point => router.push({
					pathname: "/booking",
					params: { lat: String(point.latitude), lon: String(point.longitude) }
				}) : undefined}
				userLocation={currentLocation.location}
				pickup={
					trip
						? {
								latitude: trip.pickupLatitude,
								longitude: trip.pickupLongitude,
								label: "Alış"
							}
						: null
				}
				destination={
					trip
						? {
								latitude: trip.destinationLatitude,
								longitude: trip.destinationLongitude,
								label: "Varış"
							}
						: null
				}
				nearbyDrivers={trip ? [] : (nearbyDriversQuery.data ?? [])}
				topInset={insets.top + 64}
				bottomInset={320}
			/>

			{/* Floating Top Bar */}
			<View style={[styles.topOverlay, { top: insets.top + 12 }]} pointerEvents="box-none">
				<Pressable accessibilityRole="button" accessibilityLabel="Konum seç" onPress={currentLocation.chooseLocation} style={styles.topPill}>
					<View style={styles.brandDot}>
						<Text style={styles.brandText}>r</Text>
					</View>
					<View style={styles.topPillText}>
						<Text style={styles.greeting} numberOfLines={1}>
							{user ? `Merhaba, ${user.firstName}` : "rydr’a hoş geldin"}
						</Text>
						<Text style={styles.locationSub} numberOfLines={1}>
							{currentLocation.location?.address ??
								(currentLocation.status === "loading"
									? "Konumun bulunuyor…"
									: "Alış noktasını seçmek için Nereye? alanına dokun.")}
						</Text>
					</View>
					<Ionicons name="chevron-down" size={16} color={colors.accentBlue} />
				</Pressable>

				<Pressable
					accessibilityRole="button"
					accessibilityLabel="Hesabım"
					style={({ pressed }) => [styles.avatarButton, pressed && styles.pressed]}
					onPress={() => router.push("/profile")}
				>
					<Ionicons name="person" size={18} color={colors.primaryText} />
				</Pressable>
			</View>

			{/* Uber Bottom Sheet */}
			<View style={styles.sheetContainer}>
				<BottomSheet style={styles.sheet}>
					<ScrollView
						showsVerticalScrollIndicator={false}
						contentContainerStyle={styles.sheetContent}
					>
						{activeTripQuery.isLoading ? (
							<LoadingState message="Yolculuğun kontrol ediliyor…" />
						) : activeTripQuery.isError && !trip ? (
							<ErrorState
								message={errorMessage(activeTripQuery.error)}
								onRetry={() => activeTripQuery.refetch()}
							/>
						) : trip ? (
							<View style={styles.activeTripBox}>
								<View style={styles.activeHeader}>
									<View style={styles.activeTitleWrap}>
										<Text style={styles.activeEyebrow}>DEVAM EDEN YOLCULUK</Text>
										<Text style={styles.activeTitle}>
											{Number(trip.fare).toFixed(2)} ₺
										</Text>
									</View>
									<StatusPill status={trip.status} />
								</View>

								<View style={styles.routeSummary}>
									<View style={styles.routeIndicator}>
										<View style={styles.dotStart} />
										<View style={styles.routeLine} />
										<View style={styles.dotEnd} />
									</View>
									<View style={styles.routeCoords}>
										<Text style={styles.coordText}>
											Alış · {placeName(trip.pickupLatitude, trip.pickupLongitude)}
										</Text>
										<Text style={styles.coordText}>
											Varış · {placeName(trip.destinationLatitude, trip.destinationLongitude)}
										</Text>
									</View>
								</View>

								<Button
									title="Canlı takip et"
									icon="navigate"
									onPress={() =>
										router.push({
											pathname: "/trip/[id]",
											params: { id: trip.id }
										})
									}
								/>
							</View>
						) : (
							<>
								{/* Uber "Where to?" Search Pill */}
								<Pressable
									accessibilityRole="button"
									accessibilityLabel="Nereye?"
									style={({ pressed }) => [styles.whereToPill, pressed && styles.pressed]}
									onPress={() => router.push("/booking")}
								>
									<Ionicons name="search" size={22} color={colors.primary} />
									<Text style={styles.whereToText}>Nereye?</Text>
									<View style={styles.nowChip}>
										<Ionicons name="time" size={14} color={colors.text} />
										<Text style={styles.nowChipText}>Şimdi</Text>
										<Ionicons name="chevron-down" size={14} color={colors.text} />
									</View>
								</Pressable>

								{DEMO && Platform.OS !== "web" && (
									<Text style={styles.locationSub}>Varış noktası seçmek için haritaya basılı tut.</Text>
								)}
								{/* Uber Suggestions Grid */}
								<View style={styles.sectionHeader}>
									<Text style={styles.sectionTitle}>Öneriler</Text>
								</View>
								<View style={styles.suggestionsRow}>
									<Pressable
										style={({ pressed }) => [
											styles.suggestionTile,
											pressed && styles.pressed
										]}
										onPress={() => router.push("/booking")}
									>
										<View style={styles.suggestionIconBox}>
											<Ionicons name="car-sport" size={26} color={colors.primary} />
										</View>
										<Text style={styles.suggestionLabel}>Araç çağır</Text>
									</Pressable>

									<Pressable
										style={({ pressed }) => [
											styles.suggestionTile,
											pressed && styles.pressed
										]}
										onPress={() => router.push("/payment")}
									>
										<View style={styles.suggestionIconBox}>
											<Ionicons name="wallet" size={24} color={colors.accentBlue} />
										</View>
										<Text style={styles.suggestionLabel}>Cüzdan</Text>
									</Pressable>

									<Pressable
										style={({ pressed }) => [
											styles.suggestionTile,
											pressed && styles.pressed
										]}
										onPress={() => router.push("/trips")}
									>
										<View style={styles.suggestionIconBox}>
											<Ionicons name="receipt" size={24} color={colors.accentBlue} />
										</View>
										<Text style={styles.suggestionLabel}>Yolculuklar</Text>
									</Pressable>

									<Pressable
										style={({ pressed }) => [
											styles.suggestionTile,
											pressed && styles.pressed
										]}
										onPress={() => router.push("/profile")}
									>
										<View style={styles.suggestionIconBox}>
											<Ionicons name="person" size={24} color={colors.accentBlue} />
										</View>
										<Text style={styles.suggestionLabel}>
											Hesabım
										</Text>
									</Pressable>
								</View>

								{/* Recent Destinations / Trips Shortcut */}
								{recentTrips.length > 0 ? (
									<View style={styles.recentList}>
										{recentTrips.slice(0, 2).map((past) => (
											<Pressable
												key={past.id}
												style={({ pressed }) => [
													styles.recentRow,
													pressed && styles.pressed
												]}
												onPress={() =>
													router.push({
														pathname: "/trip/[id]",
														params: { id: past.id }
													})
												}
											>
												<View style={styles.recentIcon}>
													<Ionicons name="time-outline" size={18} color={colors.text} />
												</View>
												<View style={styles.recentInfo}>
													<Text style={styles.recentTitle} numberOfLines={1}>
														{placeName(past.destinationLatitude, past.destinationLongitude)}
													</Text>
													<Text style={styles.recentSub} numberOfLines={1}>
														{new Date(past.createdAt).toLocaleDateString("tr-TR")} · ₺{Number(past.fare).toFixed(2)}
													</Text>
												</View>
												<Ionicons
													name="chevron-forward"
													size={16}
													color={colors.subtle}
												/>
											</Pressable>
										))}
									</View>
								) : null}
							</>
						)}
					</ScrollView>
				</BottomSheet>
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	root: {
		flex: 1,
		backgroundColor: colors.mapCanvas
	},
	topOverlay: {
		position: "absolute",
		left: spacing.lg,
		right: spacing.lg,
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm
	},
	topPill: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm,
		backgroundColor: colors.surface,
		borderRadius: radius.pill,
		paddingVertical: 8,
		paddingHorizontal: 10,
		borderWidth: 1,
		borderColor: colors.border,
		...shadows.floating
	},
	brandDot: {
		width: 32,
		height: 32,
		borderRadius: 16,
		backgroundColor: colors.primary,
		alignItems: "center",
		justifyContent: "center"
	},
	brandText: {
		fontSize: 16,
		fontWeight: "800",
		color: colors.primaryText
	},
	topPillText: {
		flex: 1
	},
	greeting: {
		fontSize: 14,
		fontWeight: "700",
		color: colors.text
	},
	locationSub: {
		fontSize: 12,
		color: colors.muted
	},
	avatarButton: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: colors.accentBlue,
		alignItems: "center",
		justifyContent: "center",
		...shadows.floating
	},
	sheetContainer: {
		position: "absolute",
		left: 0,
		right: 0,
		bottom: 0,
		maxHeight: "56%"
	},
	sheet: {
		paddingBottom: spacing.lg
	},
	sheetContent: {
		gap: spacing.lg,
		paddingBottom: spacing.xs
	},
	whereToPill: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md,
		backgroundColor: colors.surfaceSubtle,
		borderRadius: radius.pill,
		paddingLeft: 18,
		paddingRight: 10,
		paddingVertical: 10
	},
	whereToText: {
		flex: 1,
		fontSize: 19,
		fontWeight: "700",
		color: colors.text,
		letterSpacing: -0.3
	},
	nowChip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		backgroundColor: colors.surface,
		borderRadius: radius.pill,
		paddingHorizontal: 12,
		paddingVertical: 8,
		...shadows.subtle
	},
	nowChipText: {
		fontSize: 13,
		fontWeight: "700",
		color: colors.text
	},
	sectionHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
	},
	sectionTitle: {
		fontSize: 17,
		fontWeight: "700",
		color: colors.text
	},
	suggestionsRow: {
		flexDirection: "row",
		gap: spacing.sm
	},
	suggestionTile: {
		flex: 1,
		alignItems: "center",
		gap: 6
	},
	suggestionIconBox: {
		width: "100%",
		height: 64,
		borderRadius: radius.md,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
	},
	suggestionLabel: {
		fontSize: 12,
		fontWeight: "600",
		color: colors.text
	},
	recentList: {
		borderTopWidth: 1,
		borderTopColor: colors.border,
		paddingTop: spacing.xs
	},
	recentRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md,
		paddingVertical: 10
	},
	recentIcon: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
	},
	recentInfo: {
		flex: 1,
		gap: 2
	},
	recentTitle: {
		fontSize: 14,
		fontWeight: "600",
		color: colors.text
	},
	recentSub: {
		fontSize: 12,
		color: colors.muted
	},
	activeTripBox: {
		gap: spacing.md
	},
	activeHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
	},
	activeTitleWrap: {
		gap: 2
	},
	activeEyebrow: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.2,
		color: colors.accentBlue
	},
	activeTitle: {
		fontSize: 24,
		fontWeight: "800",
		color: colors.text
	},
	routeSummary: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md,
		backgroundColor: colors.surfaceMuted,
		padding: spacing.md,
		borderRadius: radius.md
	},
	routeIndicator: {
		alignItems: "center",
		gap: 3
	},
	dotStart: {
		width: 8,
		height: 8,
		borderRadius: 4,
		backgroundColor: colors.primary
	},
	routeLine: {
		width: 2,
		height: 16,
		backgroundColor: colors.subtle
	},
	dotEnd: {
		width: 8,
		height: 8,
		backgroundColor: colors.primary
	},
	routeCoords: {
		flex: 1,
		gap: 6
	},
	coordText: {
		fontSize: 13,
		fontWeight: "600",
		color: colors.text
	},
	pressed: {
		opacity: 0.7
	}
})

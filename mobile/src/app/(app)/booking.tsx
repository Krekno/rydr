import { BackButton } from "@/components/ui/BackButton"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { Notice } from "@/components/ui/Notice"
import { ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { TextField } from "@/components/ui/TextField"
import { NOMINATIM_ATTRIBUTION, reverseGeocode, type PlaceResult } from "@/features/geocoding/nominatim"
import { usePlaceSearch } from "@/features/geocoding/queries"
import { useCurrentLocation } from "@/features/location/useCurrentLocation"
import { RydrMap } from "@/features/map/RydrMap"
import type { MapPoint } from "@/features/map/RydrMap.types"
import { createTrip, estimateTrip, getTripRoute } from "@/features/trips/api"
import { tripKeys, useActiveTrip } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { formatDistance, formatDuration } from "@/lib/geo"
import { colors, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { router } from "expo-router"
import { useState } from "react"
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	View
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

interface Pickup {
	latitude: number
	longitude: number
	label: string
	accuracy?: number | null
}

export default function BookingScreen() {
	const queryClient = useQueryClient()
	const activeTripQuery = useActiveTrip()
	const currentLocation = useCurrentLocation()

	const [pickup, setPickup] = useState<Pickup | null>(null)
	const [manualLatitude, setManualLatitude] = useState("")
	const [manualLongitude, setManualLongitude] = useState("")
	const [showManualPickup, setShowManualPickup] = useState(false)
	const [destinationQuery, setDestinationQuery] = useState("")
	const [destination, setDestination] = useState<PlaceResult | null>(null)
	const [mapSelection, setMapSelection] = useState<"pickup" | "destination" | null>(
		null
	)
	const [error, setError] = useState<string | null>(null)

	function goBack() {
		if (router.canGoBack()) {
			router.back()
		} else {
			router.replace("/")
		}
	}

	const search = usePlaceSearch(destinationQuery)

	const estimate = useQuery({
		queryKey: [
			"booking",
			"estimate",
			pickup?.latitude,
			pickup?.longitude,
			destination?.latitude,
			destination?.longitude
		],
		queryFn: () =>
			estimateTrip({
				pickupLatitude: pickup!.latitude,
				pickupLongitude: pickup!.longitude,
				destinationLatitude: destination!.latitude,
				destinationLongitude: destination!.longitude
			}),
		enabled: Boolean(pickup && destination),
		staleTime: 60_000,
		retry: 0
	})

	const route = useQuery({
		queryKey: [
			"booking",
			"route",
			pickup?.latitude,
			pickup?.longitude,
			destination?.latitude,
			destination?.longitude
		],
		queryFn: () =>
			getTripRoute({
				pickupLatitude: pickup!.latitude,
				pickupLongitude: pickup!.longitude,
				destinationLatitude: destination!.latitude,
				destinationLongitude: destination!.longitude
			}),
		enabled: Boolean(pickup && destination),
		staleTime: 5 * 60_000,
		retry: 0
	})

	const create = useMutation({
		mutationFn: createTrip,
		onSuccess: async (trip) => {
			await queryClient.invalidateQueries({ queryKey: tripKeys.all })
			router.replace({
				pathname: "/trip/[id]",
				params: { id: trip.id }
			})
		},
		onError: (mutationError) => {
			setError(errorMessage(mutationError))
		}
	})

	async function useCurrentPickup() {
		setError(null)
		const current = await currentLocation.requestLocation()

		if (!current) {
			return
		}

		setPickup({
			latitude: current.latitude,
			longitude: current.longitude,
			label: current.address ?? "Current location",
			accuracy: current.accuracy
		})
	}

	function setManualPickup() {
		const latitude = Number(manualLatitude.replace(",", "."))
		const longitude = Number(manualLongitude.replace(",", "."))

		if (
			!Number.isFinite(latitude) ||
			!Number.isFinite(longitude) ||
			Math.abs(latitude) > 90 ||
			Math.abs(longitude) > 180
		) {
			setError("Enter a valid pickup latitude and longitude.")
			return
		}

		setError(null)
		setPickup({
			latitude,
			longitude,
			label: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
			accuracy: null
		})
	}

	async function handleMapPress(point: MapPoint) {
		if (!mapSelection) {
			return
		}

		const mode = mapSelection
		const fallbackLabel = `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`
		setMapSelection(null)
		setError(null)

		if (mode === "pickup") {
			setPickup({
				latitude: point.latitude,
				longitude: point.longitude,
				label: fallbackLabel,
				accuracy: null
			})

			try {
				const label = await reverseGeocode(point.latitude, point.longitude)
				if (label) {
					setPickup((current) =>
						current &&
						current.latitude === point.latitude &&
						current.longitude === point.longitude
							? { ...current, label }
							: current
					)
				}
			} catch {
				// Keep the coordinate fallback when reverse geocoding is unavailable.
			}
			return
		}

		const placeId = `map-${point.latitude.toFixed(5)}-${point.longitude.toFixed(5)}`
		setDestination({
			placeId,
			displayName: fallbackLabel,
			latitude: point.latitude,
			longitude: point.longitude,
			type: "map"
		})

		try {
			const label = await reverseGeocode(point.latitude, point.longitude)
			if (label) {
				setDestination((current) =>
					current?.placeId === placeId
						? { ...current, displayName: label }
						: current
				)
			}
		} catch {
			// Keep the coordinate fallback when reverse geocoding is unavailable.
		}
	}

	function requestRide() {
		if (activeTripQuery.isLoading) {
			setError("Checking your current trip. Try again in a moment.")
			return
		}

		if (activeTripQuery.data) {
			router.push({
				pathname: "/trip/[id]",
				params: { id: activeTripQuery.data.id }
			})
			return
		}

		if (!pickup || !destination) {
			setError("Choose a pickup and a destination first.")
			return
		}

		setError(null)
		create.mutate({
			pickupLatitude: pickup.latitude,
			pickupLongitude: pickup.longitude,
			destinationLatitude: destination.latitude,
			destinationLongitude: destination.longitude
		})
	}

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<BackButton onPress={goBack} />
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
				<View style={styles.titleBlock}>
					<Text style={styles.title}>Request a ride</Text>
					<Text style={styles.subtitle}>
						Choose a pickup, search a destination, and confirm the fare.
					</Text>
				</View>

				{error ? <Notice message={error} /> : null}

				{activeTripQuery.data ? (
					<Card>
						<View style={styles.rowBetween}>
							<Text style={styles.cardTitle}>Active trip</Text>
							<StatusPill status={activeTripQuery.data.status} />
						</View>
						<Text style={styles.muted}>
							Finish or cancel the current trip before requesting another.
						</Text>
						<Button
							title="Open active trip"
							icon="arrow-forward"
							onPress={() =>
								router.push({
									pathname: "/trip/[id]",
									params: { id: activeTripQuery.data!.id }
								})
							}
						/>
					</Card>
				) : null}

				<Card style={styles.mapCard}>
					<Text style={styles.cardLabel}>MAP</Text>
					<RydrMap
						pickup={pickup}
						destination={destination}
						routeCoordinates={route.data?.geometry?.coordinates ?? null}
						onMapPress={(point) => {
							void handleMapPress(point)
						}}
						style={styles.map}
					/>
					<View style={styles.mapActions}>
						<Button
							title={mapSelection === "pickup" ? "Cancel" : "Pick pickup"}
							icon="location-outline"
							variant={mapSelection === "pickup" ? "primary" : "secondary"}
							size="sm"
							style={styles.flex}
							onPress={() =>
								setMapSelection((current) =>
									current === "pickup" ? null : "pickup"
								)
							}
						/>
						<Button
							title={mapSelection === "destination" ? "Cancel" : "Pick destination"}
							icon="flag-outline"
							variant={mapSelection === "destination" ? "primary" : "secondary"}
							size="sm"
							style={styles.flex}
							onPress={() =>
								setMapSelection((current) =>
									current === "destination" ? null : "destination"
								)
							}
						/>
					</View>
					{mapSelection ? (
						<Notice
							tone="info"
							message={`Tap the map to set your ${mapSelection}.`}
						/>
					) : null}
					{route.isError ? (
						<Notice
							tone="info"
							message="Route preview unavailable. Fare estimate still works."
						/>
					) : null}
				</Card>

				<Card>
					<Text style={styles.cardLabel}>PICKUP</Text>
					{pickup ? (
						<View style={styles.selectedPlace}>
							<View style={styles.placeIcon}>
								<Ionicons name="location-outline" size={18} color={colors.text} />
							</View>
							<View style={styles.placeText}>
								<Text style={styles.cardTitle}>{pickup.label}</Text>
								<Text style={styles.muted}>
									{pickup.latitude.toFixed(5)}, {pickup.longitude.toFixed(5)}
								</Text>
								{pickup.accuracy !== null && pickup.accuracy !== undefined ? (
									<Text style={styles.caption}>
										GPS accuracy ±{Math.round(pickup.accuracy)} m
									</Text>
								) : null}
							</View>
						</View>
					) : (
						<Text style={styles.muted}>
							Use your current location or enter coordinates below.
						</Text>
					)}

					<Button
						title={
							currentLocation.status === "loading"
								? "Reading location…"
								: "Use current location"
						}
						icon="locate-outline"
						variant="secondary"
						loading={currentLocation.status === "loading"}
						onPress={useCurrentPickup}
					/>

					{currentLocation.error ? <Notice message={currentLocation.error} /> : null}

					<Pressable
						accessibilityRole="button"
						style={styles.manualToggle}
						onPress={() => setShowManualPickup((visible) => !visible)}
					>
						<Text style={styles.manualToggleText}>
							{showManualPickup ? "Hide coordinate entry" : "Enter coordinates manually"}
						</Text>
						<Ionicons
							name={showManualPickup ? "chevron-up" : "chevron-down"}
							size={18}
							color={colors.muted}
						/>
					</Pressable>

					{showManualPickup ? (
						<View style={styles.manualSection}>
							<View style={styles.manualRow}>
								<TextField
									containerStyle={styles.manualInput}
									placeholder="Latitude"
									value={manualLatitude}
									onChangeText={setManualLatitude}
									keyboardType="numeric"
								/>
								<TextField
									containerStyle={styles.manualInput}
									placeholder="Longitude"
									value={manualLongitude}
									onChangeText={setManualLongitude}
									keyboardType="numeric"
								/>
							</View>
							<Button
								title="Set manual pickup"
								variant="secondary"
								size="sm"
								onPress={setManualPickup}
							/>
						</View>
					) : null}
				</Card>

				<Card>
					<Text style={styles.cardLabel}>DESTINATION</Text>

					{destination ? (
						<View style={styles.selectedPlace}>
							<View style={styles.placeIcon}>
								<Ionicons name="flag-outline" size={18} color={colors.text} />
							</View>
							<View style={styles.placeText}>
								<Text style={styles.cardTitle}>{destination.displayName}</Text>
								<Text style={styles.muted}>
									{destination.latitude.toFixed(5)},{" "}
									{destination.longitude.toFixed(5)}
								</Text>
							</View>
						</View>
					) : (
						<>
							<TextField
								label="Search"
								placeholder="Search an address or place"
								value={destinationQuery}
								onChangeText={setDestinationQuery}
								autoCorrect={false}
							/>

							{search.isFetching ? (
								<View style={styles.searching}>
									<ActivityIndicator size="small" color={colors.text} />
									<Text style={styles.muted}>Searching…</Text>
								</View>
							) : null}

							{search.isError ? <Notice message={errorMessage(search.error)} /> : null}

							{search.data?.map((place) => (
								<Pressable
									key={place.placeId}
									accessibilityRole="button"
									style={({ pressed }) => [
										styles.result,
										pressed && styles.resultPressed
									]}
									onPress={() => {
										setDestination(place)
										setError(null)
									}}
								>
									<Ionicons
										name="location-outline"
										size={18}
										color={colors.muted}
									/>
									<Text style={styles.resultText} numberOfLines={2}>
										{place.displayName}
									</Text>
								</Pressable>
							))}

							<Text style={styles.attribution}>{NOMINATIM_ATTRIBUTION}</Text>
						</>
					)}

					{destination ? (
						<Button
							title="Change destination"
							variant="secondary"
							size="sm"
							onPress={() => {
								setDestination(null)
								setDestinationQuery("")
							}}
						/>
					) : null}
				</Card>

				{pickup && destination ? (
					<Card>
						<Text style={styles.cardLabel}>ESTIMATE</Text>
						{estimate.isLoading ? (
							<LoadingState message="Calculating fare…" />
						) : estimate.isError ? (
							<ErrorState
								message={errorMessage(estimate.error)}
								onRetry={() => estimate.refetch()}
							/>
						) : estimate.data ? (
							<>
								<View style={styles.rowBetween}>
									<Text style={styles.muted}>Distance</Text>
									<Text style={styles.value}>
										{formatDistance(estimate.data.distanceMeters)}
									</Text>
								</View>
								<View style={styles.rowBetween}>
									<Text style={styles.muted}>Duration</Text>
									<Text style={styles.value}>
										{formatDuration(estimate.data.durationSeconds)}
									</Text>
								</View>
								<View style={styles.estimateDivider} />
								<View style={styles.rowBetween}>
									<Text style={styles.cardTitle}>Fare</Text>
									<Text style={styles.fare}>
										{estimate.data.fare.toFixed(2)} {estimate.data.currency}
									</Text>
								</View>
							</>
						) : null}
					</Card>
				) : null}

				<Button
					title={activeTripQuery.data ? "Open active trip" : "Request ride"}
					icon="arrow-forward"
					onPress={requestRide}
					loading={create.isPending}
					disabled={
						activeTripQuery.isLoading ||
						(!activeTripQuery.data &&
							(!pickup ||
								!destination ||
								estimate.isLoading ||
								estimate.isError))
					}
				/>
			</KeyboardScreen>
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: colors.background
	},
	header: {
		paddingHorizontal: spacing.xxl,
		paddingTop: spacing.xs
	},
	container: {
		padding: spacing.xxl,
		gap: spacing.lg,
		paddingBottom: 48
	},
	titleBlock: {
		gap: spacing.xs
	},
	title: {
		fontSize: typography.title,
		fontWeight: "700",
		letterSpacing: -0.5,
		color: colors.text
	},
	subtitle: {
		fontSize: typography.body,
		lineHeight: 22,
		color: colors.muted
	},
	cardLabel: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.4,
		color: colors.subtle
	},
	mapCard: {
		gap: spacing.md
	},
	map: {
		height: 260
	},
	mapActions: {
		flexDirection: "row",
		gap: spacing.sm
	},
	flex: {
		flex: 1
	},
	cardTitle: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	muted: {
		fontSize: typography.body,
		lineHeight: 21,
		color: colors.muted
	},
	value: {
		fontSize: typography.body,
		fontWeight: "600",
		color: colors.text
	},
	fare: {
		fontSize: 24,
		fontWeight: "700",
		color: colors.text
	},
	rowBetween: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: spacing.md
	},
	selectedPlace: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: spacing.md
	},
	placeIcon: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: colors.surfaceMuted,
		alignItems: "center",
		justifyContent: "center"
	},
	placeText: {
		flex: 1,
		gap: spacing.xs
	},
	manualToggle: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		minHeight: 40,
		paddingTop: spacing.xs
	},
	manualToggleText: {
		fontSize: typography.label,
		fontWeight: "600",
		color: colors.muted
	},
	manualSection: {
		gap: spacing.sm
	},
	manualRow: {
		flexDirection: "row",
		gap: spacing.sm
	},
	manualInput: {
		flex: 1
	},
	searching: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm
	},
	result: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm,
		paddingVertical: spacing.md,
		borderTopWidth: 1,
		borderTopColor: colors.border
	},
	resultPressed: {
		opacity: 0.55
	},
	resultText: {
		flex: 1,
		fontSize: typography.body,
		color: colors.text
	},
	attribution: {
		fontSize: typography.caption,
		color: colors.subtle,
		marginTop: spacing.xs
	},
	estimateDivider: {
		height: 1,
		backgroundColor: colors.border,
		marginVertical: spacing.xs
	},
	caption: {
		fontSize: typography.caption,
		color: colors.subtle
	}
})

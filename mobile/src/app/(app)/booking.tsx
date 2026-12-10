import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { TextField } from "@/components/ui/TextField"
import { usePlaceSearch } from "@/features/geocoding/queries"
import { NOMINATIM_ATTRIBUTION, type PlaceResult } from "@/features/geocoding/nominatim"
import { useCurrentLocation } from "@/features/location/useCurrentLocation"
import { createTrip, estimateTrip } from "@/features/trips/api"
import { useActiveTrip, tripKeys } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { formatDistance, formatDuration } from "@/lib/geo"
import { Ionicons } from "@expo/vector-icons"
import { router } from "expo-router"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	View
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { colors, spacing, typography } from "@/theme/tokens"

interface Pickup {
	latitude: number
	longitude: number
	label: string
}

export default function BookingScreen() {
	const queryClient = useQueryClient()
	const activeTripQuery = useActiveTrip()
	const currentLocation = useCurrentLocation()

	const [pickup, setPickup] = useState<Pickup | null>(null)
	const [manualLatitude, setManualLatitude] = useState("")
	const [manualLongitude, setManualLongitude] = useState("")
	const [destinationQuery, setDestinationQuery] = useState("")
	const [destination, setDestination] = useState<PlaceResult | null>(null)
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
			label: current.address ?? "Current location"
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
			label: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
		})
	}

	function requestRide() {
		if (activeTripQuery.isLoading) {
			setError("Checking your current trip. Try again in a moment.")
			return
		}

		if (!pickup || !destination) {
			setError("Choose a pickup and a destination first.")
			return
		}

		if (activeTripQuery.data) {
			router.push({
				pathname: "/trip/[id]",
				params: { id: activeTripQuery.data.id }
			})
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
				<Button title="Back" variant="ghost" onPress={goBack} />
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
					<Text style={styles.title}>Request a ride</Text>
					<Text style={styles.subtitle}>
						Use your location, search a destination, and confirm the fare.
					</Text>

					{error ? <Text style={styles.error}>{error}</Text> : null}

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
								onPress={() =>
									router.push({
										pathname: "/trip/[id]",
										params: { id: activeTripQuery.data!.id }
									})
								}
							/>
						</Card>
					) : null}

					<Card>
						<Text style={styles.cardLabel}>PICKUP</Text>
						{pickup ? (
							<>
								<Text style={styles.cardTitle}>{pickup.label}</Text>
								<Text style={styles.muted}>
									{pickup.latitude.toFixed(5)}, {pickup.longitude.toFixed(5)}
								</Text>
							</>
						) : (
							<Text style={styles.muted}>Choose your current location or enter coordinates.</Text>
						)}

						<Button
							title={
								currentLocation.status === "loading"
									? "Reading location…"
									: "Use current location"
							}
							variant="secondary"
							loading={currentLocation.status === "loading"}
							onPress={useCurrentPickup}
						/>

						{currentLocation.error ? (
							<Text style={styles.error}>{currentLocation.error}</Text>
						) : null}

						<View style={styles.manualRow}>
							<TextField
								style={styles.manualInput}
								placeholder="Latitude"
								value={manualLatitude}
								onChangeText={setManualLatitude}
								keyboardType="numeric"
							/>
							<TextField
								style={styles.manualInput}
								placeholder="Longitude"
								value={manualLongitude}
								onChangeText={setManualLongitude}
								keyboardType="numeric"
							/>
						</View>
						<Button title="Set manual pickup" variant="ghost" onPress={setManualPickup} />
					</Card>

					<Card>
						<Text style={styles.cardLabel}>DESTINATION</Text>

						{destination ? (
							<>
								<Text style={styles.cardTitle}>{destination.displayName}</Text>
								<Text style={styles.muted}>
									{destination.latitude.toFixed(5)}, {destination.longitude.toFixed(5)}
								</Text>
								<Button
									title="Change destination"
									variant="ghost"
									onPress={() => {
										setDestination(null)
										setDestinationQuery("")
									}}
								/>
							</>
						) : (
							<>
								<TextField
									placeholder="Search an address or place"
									value={destinationQuery}
									onChangeText={setDestinationQuery}
									autoCorrect={false}
								/>

								{search.isFetching ? (
									<View style={styles.searching}>
										<ActivityIndicator size="small" />
										<Text style={styles.muted}>Searching…</Text>
									</View>
								) : null}

								{search.isError ? (
									<Text style={styles.error}>{errorMessage(search.error)}</Text>
								) : null}

								{search.data?.map((place) => (
									<Pressable
										key={place.placeId}
										accessibilityRole="button"
										style={styles.result}
										onPress={() => {
											setDestination(place)
											setError(null)
										}}
									>
										<Ionicons
											name="location-outline"
											size={18}
											color={colors.accent}
										/>
										<Text style={styles.resultText} numberOfLines={2}>
											{place.displayName}
										</Text>
									</Pressable>
								))}

								<Text style={styles.attribution}>{NOMINATIM_ATTRIBUTION}</Text>
							</>
						)}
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
									<View style={styles.rowBetween}>
										<Text style={styles.muted}>Fare</Text>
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
						onPress={requestRide}
						loading={create.isPending}
						disabled={
							activeTripQuery.isLoading ||
							Boolean(activeTripQuery.data) ||
							!pickup ||
							!destination ||
							estimate.isLoading ||
							estimate.isError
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
		paddingHorizontal: spacing.md,
		paddingTop: spacing.xs
	},
	container: {
		padding: spacing.xxl,
		gap: spacing.lg,
		paddingBottom: 48
	},
	title: {
		fontSize: typography.title,
		fontWeight: "700",
		color: colors.text
	},
	subtitle: {
		fontSize: typography.body,
		lineHeight: 22,
		color: colors.muted,
		marginTop: -spacing.sm
	},
	cardLabel: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.5,
		color: colors.subtle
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
		fontSize: 20,
		fontWeight: "700",
		color: colors.text
	},
	rowBetween: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: spacing.md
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
	resultText: {
		flex: 1,
		fontSize: typography.body,
		color: colors.text
	},
	attribution: {
		fontSize: typography.caption,
		color: colors.subtle,
		marginTop: spacing.sm
	},
	error: {
		color: colors.danger,
		fontSize: typography.body
	}
})

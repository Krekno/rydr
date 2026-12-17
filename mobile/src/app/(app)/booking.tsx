import { Button } from "@/components/ui/Button"
import { Notice } from "@/components/ui/Notice"
import { TextField } from "@/components/ui/TextField"
import {
	NOMINATIM_ATTRIBUTION,
	reverseGeocode,
	type PlaceResult
} from "@/features/geocoding/nominatim"
import { usePlaceSearch } from "@/features/geocoding/queries"
import { useCurrentLocation } from "@/features/location/useCurrentLocation"
import { RydrMap } from "@/features/map/RydrMap"
import type {
	MapOrnamentPosition,
	MapPoint
} from "@/features/map/RydrMap.types"
import { createTrip, estimateTrip, getTripRoute } from "@/features/trips/api"
import { tripKeys, useActiveTrip } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { formatDistance, formatDuration } from "@/lib/geo"
import { colors, radius, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { router } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { useCallback, useEffect, useState } from "react"
import {
	ActivityIndicator,
	BackHandler,
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

type BookingStep = "pickup" | "destination" | "review"

interface Pickup {
	latitude: number
	longitude: number
	label: string
	accuracy?: number | null
}

const MAP_FIT_PADDING = { top: 210, right: 32, bottom: 420, left: 32 }
const MAP_ATTRIBUTION_POSITION: MapOrnamentPosition = { top: 190, right: 12 }

export default function BookingScreen() {
	const queryClient = useQueryClient()
	const activeTripQuery = useActiveTrip()
	const currentLocation = useCurrentLocation()

	const [step, setStep] = useState<BookingStep>("pickup")
	const [pickup, setPickup] = useState<Pickup | null>(null)
	const [destination, setDestination] = useState<PlaceResult | null>(null)
	const [searchQuery, setSearchQuery] = useState("")
	const [manualLatitude, setManualLatitude] = useState("")
	const [manualLongitude, setManualLongitude] = useState("")
	const [showManualPickup, setShowManualPickup] = useState(false)
	const [error, setError] = useState<string | null>(null)

	const goToStep = useCallback((nextStep: BookingStep) => {
		setStep(nextStep)
		setSearchQuery("")
		setError(null)
		setShowManualPickup(false)
	}, [])

	useEffect(() => {
		const subscription = BackHandler.addEventListener(
			"hardwareBackPress",
			() => {
				if (step === "review") {
					goToStep("destination")
					return true
				}
				if (step === "destination") {
					goToStep("pickup")
					return true
				}
				if (router.canGoBack()) {
					router.back()
				} else {
					router.replace("/")
				}
				return true
			}
		)

		return () => subscription.remove()
	}, [goToStep, step])

	const search = usePlaceSearch(searchQuery)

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

	function handleBack() {
		if (step === "review") {
			goToStep("destination")
			return
		}
		if (step === "destination") {
			goToStep("pickup")
			return
		}
		if (router.canGoBack()) {
			router.back()
		} else {
			router.replace("/")
		}
	}

	function clearDestinationIfPickupChanged(point: {
		latitude: number
		longitude: number
	}) {
		if (
			!pickup ||
			pickup.latitude !== point.latitude ||
			pickup.longitude !== point.longitude
		) {
			setDestination(null)
		}
	}

	async function handleMapPress(point: MapPoint) {
		if (step === "review") {
			return
		}

		const fallbackLabel = `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`
		setError(null)

		if (step === "pickup") {
			clearDestinationIfPickupChanged(point)
			setPickup({
				latitude: point.latitude,
				longitude: point.longitude,
				label: fallbackLabel,
				accuracy: null
			})
			goToStep("destination")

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
		goToStep("review")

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

	function handlePlaceSelect(place: PlaceResult) {
		setError(null)
		setSearchQuery("")

		if (step === "pickup") {
			clearDestinationIfPickupChanged(place)
			setPickup({
				latitude: place.latitude,
				longitude: place.longitude,
				label: place.displayName,
				accuracy: null
			})
			goToStep("destination")
			return
		}

		if (step === "destination") {
			setDestination(place)
			goToStep("review")
		}
	}

	async function selectCurrentPickup() {
		setError(null)
		const current = await currentLocation.requestLocation()

		if (!current) {
			return
		}

		clearDestinationIfPickupChanged(current)
		setPickup({
			latitude: current.latitude,
			longitude: current.longitude,
			label: current.address ?? "Current location",
			accuracy: current.accuracy
		})
		goToStep("destination")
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

		clearDestinationIfPickupChanged({ latitude, longitude })
		setError(null)
		setPickup({
			latitude,
			longitude,
			label: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
			accuracy: null
		})
		goToStep("destination")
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

	const stepNumber = step === "pickup" ? 1 : step === "destination" ? 2 : 3

	const promptTitle =
		step === "pickup"
			? "Choose pickup"
			: step === "destination"
				? "Choose destination"
				: "Review your trip"

	const promptSubtitle =
		step === "pickup"
			? "Tap the map to set your pickup location."
			: step === "destination"
				? "Tap the map to set where you are going."
				: "Check the route and fare before requesting."

	function renderSearchResults() {
		return (
			<>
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
							pressed && styles.pressed
						]}
						onPress={() => handlePlaceSelect(place)}
					>
						<Ionicons name="location-outline" size={18} color={colors.muted} />
						<Text style={styles.resultText} numberOfLines={2}>
							{place.displayName}
						</Text>
					</Pressable>
				))}

				<Text style={styles.attribution}>{NOMINATIM_ATTRIBUTION}</Text>
			</>
		)
	}

	function renderPickupSheet() {
		return (
			<>
				<Button
					title={
						currentLocation.status === "loading"
							? "Reading location…"
							: "Use current location"
					}
					icon="locate-outline"
					variant="secondary"
					loading={currentLocation.status === "loading"}
					onPress={() => {
						void selectCurrentPickup()
					}}
				/>

				{currentLocation.error ? <Notice message={currentLocation.error} /> : null}

				<TextField
					label="Search pickup"
					placeholder="Search an address or place"
					value={searchQuery}
					onChangeText={setSearchQuery}
					autoCorrect={false}
				/>

				{renderSearchResults()}

				<Pressable
					accessibilityRole="button"
					style={styles.manualToggle}
					onPress={() => setShowManualPickup((visible) => !visible)}
				>
					<Text style={styles.manualToggleText}>
						{showManualPickup
							? "Hide coordinate entry"
							: "Enter coordinates manually"}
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
								containerStyle={styles.flex}
								placeholder="Latitude"
								value={manualLatitude}
								onChangeText={setManualLatitude}
								keyboardType="numeric"
							/>
							<TextField
								containerStyle={styles.flex}
								placeholder="Longitude"
								value={manualLongitude}
								onChangeText={setManualLongitude}
								keyboardType="numeric"
							/>
						</View>
						<Button
							title="Use manual pickup"
							variant="secondary"
							size="sm"
							onPress={setManualPickup}
						/>
					</View>
				) : null}
			</>
		)
	}

	function renderDestinationSheet() {
		return (
			<>
				<View style={styles.placeRow}>
					<View style={styles.placeIcon}>
						<Ionicons name="location-outline" size={18} color={colors.text} />
					</View>
					<View style={styles.placeText}>
						<Text style={styles.cardLabel}>PICKUP</Text>
						<Text style={styles.placeTitle} numberOfLines={2}>
							{pickup?.label ?? "Selected on map"}
						</Text>
					</View>
				</View>

				<TextField
					label="Search destination"
					placeholder="Search an address or place"
					value={searchQuery}
					onChangeText={setSearchQuery}
					autoCorrect={false}
				/>

				{renderSearchResults()}
			</>
		)
	}

	function renderReviewSheet() {
		return (
			<>
				<View style={styles.reviewPlaces}>
					<View style={styles.placeRow}>
						<View style={styles.placeIcon}>
							<Ionicons name="location-outline" size={18} color={colors.text} />
						</View>
						<View style={styles.placeText}>
							<Text style={styles.cardLabel}>PICKUP</Text>
							<Text style={styles.placeTitle} numberOfLines={2}>
								{pickup?.label ?? "Pickup"}
							</Text>
						</View>
						<Pressable
							accessibilityRole="button"
							accessibilityLabel="Edit pickup"
							onPress={() => goToStep("pickup")}
							style={({ pressed }) => pressed && styles.pressed}
						>
							<Text style={styles.editText}>Edit</Text>
						</Pressable>
					</View>

					<View style={styles.divider} />

					<View style={styles.placeRow}>
						<View style={styles.placeIcon}>
							<Ionicons name="flag-outline" size={18} color={colors.text} />
						</View>
						<View style={styles.placeText}>
							<Text style={styles.cardLabel}>DESTINATION</Text>
							<Text style={styles.placeTitle} numberOfLines={2}>
								{destination?.displayName ?? "Destination"}
							</Text>
						</View>
						<Pressable
							accessibilityRole="button"
							accessibilityLabel="Edit destination"
							onPress={() => goToStep("destination")}
							style={({ pressed }) => pressed && styles.pressed}
						>
							<Text style={styles.editText}>Edit</Text>
						</Pressable>
					</View>
				</View>

				{estimate.isLoading ? (
					<View style={styles.loadingRow}>
						<ActivityIndicator size="small" color={colors.text} />
						<Text style={styles.muted}>Calculating route and fare…</Text>
					</View>
				) : estimate.isError ? (
					<>
						<Notice message={errorMessage(estimate.error)} />
						<Button
							title="Retry estimate"
							variant="secondary"
							size="sm"
							onPress={() => void estimate.refetch()}
						/>
					</>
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

				{route.isLoading && !estimate.isLoading ? (
					<Text style={styles.hint}>Drawing route preview…</Text>
				) : null}
				{route.isError ? (
					<Notice
						tone="info"
						message="Route preview unavailable. Fare estimate still works."
					/>
				) : null}

				{activeTripQuery.data ? (
					<Text style={styles.hint}>
						You already have an active trip. Open it to continue.
					</Text>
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
			</>
		)
	}

	return (
		<View style={styles.screen}>
			<StatusBar style="dark" />

			<RydrMap
				pickup={pickup}
				destination={step === "pickup" ? null : destination}
				routeCoordinates={
					step === "review" ? (route.data?.geometry?.coordinates ?? null) : null
				}
				onMapPress={
					step === "review"
						? undefined
						: (point) => {
								void handleMapPress(point)
							}
				}
				fitPadding={MAP_FIT_PADDING}
				attributionPosition={MAP_ATTRIBUTION_POSITION}
				style={styles.fullMap}
			/>

			<SafeAreaView style={styles.topOverlay} edges={["top"]} pointerEvents="box-none">
				<View style={styles.topRow}>
					<Pressable
						accessibilityRole="button"
						accessibilityLabel={step === "pickup" ? "Go back" : "Previous step"}
						hitSlop={8}
						onPress={handleBack}
						style={({ pressed }) => [
							styles.roundButton,
							pressed && styles.pressed
						]}
					>
						<Ionicons name="chevron-back" size={22} color={colors.text} />
					</Pressable>

					<View style={styles.promptCard}>
						<Text style={styles.stepLabel}>STEP {stepNumber} OF 3</Text>
						<Text style={styles.promptTitle}>{promptTitle}</Text>
						<Text style={styles.promptSubtitle}>{promptSubtitle}</Text>
					</View>
				</View>
			</SafeAreaView>

			<KeyboardAvoidingView
				style={styles.sheetOverlay}
				behavior={Platform.OS === "ios" ? "padding" : "height"}
				pointerEvents="box-none"
			>
				<SafeAreaView style={styles.sheetSafe} edges={["bottom"]}>
					<ScrollView
						style={styles.sheetScroll}
						contentContainerStyle={styles.sheetContent}
						keyboardShouldPersistTaps="handled"
						showsVerticalScrollIndicator={false}
					>
						{error ? <Notice message={error} /> : null}
						{step === "pickup"
							? renderPickupSheet()
							: step === "destination"
								? renderDestinationSheet()
								: renderReviewSheet()}
					</ScrollView>
				</SafeAreaView>
			</KeyboardAvoidingView>
		</View>
	)
}

const styles = StyleSheet.create({
	screen: {
		flex: 1,
		backgroundColor: colors.background
	},
	fullMap: {
		position: "absolute",
		top: 0,
		right: 0,
		bottom: 0,
		left: 0,
		borderWidth: 0,
		borderRadius: 0
	},
	topOverlay: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		paddingHorizontal: spacing.md
	},
	topRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: spacing.sm,
		paddingTop: spacing.sm
	},
	roundButton: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: colors.surface,
		borderWidth: 1,
		borderColor: colors.border,
		alignItems: "center",
		justifyContent: "center",
		shadowColor: "#000000",
		shadowOpacity: 0.1,
		shadowRadius: 6,
		shadowOffset: { width: 0, height: 2 },
		elevation: 4
	},
	promptCard: {
		flex: 1,
		backgroundColor: colors.surface,
		borderRadius: radius.xl,
		borderWidth: 1,
		borderColor: colors.border,
		paddingHorizontal: spacing.lg,
		paddingVertical: spacing.md,
		gap: 2,
		shadowColor: "#000000",
		shadowOpacity: 0.08,
		shadowRadius: 8,
		shadowOffset: { width: 0, height: 3 },
		elevation: 4
	},
	stepLabel: {
		fontSize: 10,
		fontWeight: "700",
		letterSpacing: 1.2,
		color: colors.subtle
	},
	promptTitle: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	promptSubtitle: {
		fontSize: typography.label,
		lineHeight: 18,
		color: colors.muted
	},
	sheetOverlay: {
		position: "absolute",
		top: 0,
		right: 0,
		bottom: 0,
		left: 0,
		justifyContent: "flex-end"
	},
	sheetSafe: {
		backgroundColor: colors.surface,
		borderTopLeftRadius: radius.xl,
		borderTopRightRadius: radius.xl,
		borderWidth: 1,
		borderBottomWidth: 0,
		borderColor: colors.border,
		shadowColor: "#000000",
		shadowOpacity: 0.12,
		shadowRadius: 14,
		shadowOffset: { width: 0, height: -4 },
		elevation: 10
	},
	sheetScroll: {
		maxHeight: 440
	},
	sheetContent: {
		gap: spacing.md,
		paddingHorizontal: spacing.xl,
		paddingTop: spacing.lg,
		paddingBottom: spacing.md
	},
	cardLabel: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.4,
		color: colors.subtle
	},
	placeRow: {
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
	placeTitle: {
		fontSize: typography.body,
		fontWeight: "700",
		color: colors.text
	},
	reviewPlaces: {
		gap: spacing.md
	},
	divider: {
		height: 1,
		backgroundColor: colors.border
	},
	editText: {
		fontSize: typography.label,
		fontWeight: "700",
		color: colors.text,
		paddingVertical: spacing.xs,
		paddingHorizontal: spacing.xs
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
		color: colors.subtle
	},
	manualToggle: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		minHeight: 40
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
	flex: {
		flex: 1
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
	cardTitle: {
		fontSize: typography.heading,
		fontWeight: "700",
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
	estimateDivider: {
		height: 1,
		backgroundColor: colors.border
	},
	loadingRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm,
		paddingVertical: spacing.xs
	},
	hint: {
		fontSize: typography.label,
		lineHeight: 19,
		color: colors.muted
	},
	pressed: {
		opacity: 0.55
	}
})

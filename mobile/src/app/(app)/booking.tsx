import { categories, fleet, demoFare, arrivalSeconds } from "@/lib/fleet"
import { DEMO } from "@/lib/demo"
import { UberMapView } from "@/components/map/UberMapView"
import { BackButton } from "@/components/ui/BackButton"
import { BottomSheet } from "@/components/ui/BottomSheet"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { Notice } from "@/components/ui/Notice"
import { ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { TextField } from "@/components/ui/TextField"
import { NOMINATIM_ATTRIBUTION, type PlaceResult } from "@/features/geocoding/nominatim"
import { usePlaceSearch } from "@/features/geocoding/queries"
import { useCurrentLocation } from "@/features/location/useCurrentLocation"
import { useBuyer, useCards } from "@/features/payment/queries"
import { createTrip, estimateTrip, getTripRoute } from "@/features/trips/api"
import { tripKeys, useActiveTrip } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { formatDistance, formatDuration } from "@/lib/geo"
import { colors, radius, shadows, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { router, useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import {
	ActivityIndicator,
	ScrollView,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	View
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"

interface Pickup {
	latitude: number
	longitude: number
	label: string
	accuracy?: number | null
}

function splitPlaceName(displayName: string): { primary: string; secondary: string } {
	const parts = displayName.split(",").map((part) => part.trim()).filter(Boolean)
	if (parts.length <= 1) {
		return { primary: displayName, secondary: "" }
	}
	return {
		primary: parts[0],
		secondary: parts.slice(1, 4).join(", ")
	}
}

export default function BookingScreen() {
	const insets = useSafeAreaInsets()
	const [selected, setSelected] = useState(fleet[0])
	const category = categories[selected.category]
	const queryClient = useQueryClient()
	const activeTripQuery = useActiveTrip()
	const currentLocation = useCurrentLocation()
	const buyerQuery = useBuyer()
	const cardsQuery = useCards(Boolean(buyerQuery.data))

	const [pickup, setPickup] = useState<Pickup | null>(null)
	const [manualLatitude, setManualLatitude] = useState("")
	const [manualLongitude, setManualLongitude] = useState("")
	const [showManualPickup, setShowManualPickup] = useState(false)
	const [destinationQuery, setDestinationQuery] = useState("")
	const { lat, lon } = useLocalSearchParams<{ lat?: string; lon?: string }>()
	const [destination, setDestination] = useState<PlaceResult | null>(() => {
		const latitude = Number(lat)
		const longitude = Number(lon)
		if (!DEMO || !lat || !lon || !(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) return null
		return { latitude, longitude, displayName: "Haritadaki nokta", type: "pin", placeId: "pin" }
	})
	const [error, setError] = useState<string | null>(null)

	const requestLocation = currentLocation.requestLocation

	useEffect(() => {
		let mounted = true
		async function initPickup() {
			const current = await requestLocation()
			if (mounted && current) {
				setPickup((existing) =>
					existing ?? {
						latitude: current.latitude,
						longitude: current.longitude,
						label: current.address ?? "Mevcut konum",
						accuracy: current.accuracy
					}
				)
			}
		}
		void initPickup()
		return () => {
			mounted = false
		}
	}, [requestLocation])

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

	const routeQuery = useQuery({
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

	async function selectCurrentPickup() {
		setError(null)
		const current = await currentLocation.requestLocation(true)

		if (!current) {
			return
		}

		setPickup({
			latitude: current.latitude,
			longitude: current.longitude,
			label: current.address ?? "Mevcut konum",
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
			setError("Geçerli enlem ve boylam gir.")
			return
		}

		setError(null)
		setShowManualPickup(false)
		setPickup({
			latitude,
			longitude,
			label: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
			accuracy: null
		})
	}

	function requestRide() {
		if (activeTripQuery.isLoading) {
			setError("Yolculuğun kontrol ediliyor. Biraz sonra tekrar dene.")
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
			setError("Önce alış ve varış noktalarını seç.")
			return
		}

		setError(null)
		create.mutate({
			pickupLatitude: pickup.latitude,
			pickupLongitude: pickup.longitude,
			destinationLatitude: destination.latitude,
			destinationLongitude: destination.longitude,
			...(DEMO ? { driverId: selected.id } : {})
		})
	}

	const defaultCard = cardsQuery.data?.find((c) => c.isDefault) ?? cardsQuery.data?.[0] ?? null

	// Phase 2: Route selected -> Uber Map + Ride Option Sheet
	if (pickup && destination) {
		const pickupShort = splitPlaceName(pickup.label).primary
		const destShort = splitPlaceName(destination.displayName).primary

		return (
			<View style={styles.mapRoot}>
				<UberMapView
					pickup={{
						latitude: pickup.latitude,
						longitude: pickup.longitude,
						label: pickupShort
					}}
					destination={{
						latitude: destination.latitude,
						longitude: destination.longitude,
						label: destShort
					}}
					routeCoordinates={routeQuery.data?.geometry.coordinates ?? null}
					topInset={insets.top + 60}
					bottomInset={DEMO ? 414 : 340}
					scooter={selected.category === 2}
					driverLocation={DEMO ? { latitude: pickup.latitude + selected.x, longitude: pickup.longitude + selected.y } : null}
				/>

				{/* Floating Top Controls */}
				<View style={[styles.floatingTopBar, { top: insets.top + 12 }]}>
					<BackButton floating onPress={() => setDestination(null)} />
					<Pressable
						style={({ pressed }) => [styles.routeChip, pressed && styles.pressed]}
						onPress={() => setDestination(null)}
					>
						<Text style={styles.routeChipText} numberOfLines={1}>
							{pickupShort} → {destShort}
						</Text>
						<Ionicons name="pencil" size={14} color={colors.text} />
					</Pressable>
				</View>

				{/* Ride Option Bottom Sheet */}
				<View style={styles.bottomSheetWrap}>
					<BottomSheet style={{ paddingBottom: Math.max(insets.bottom, spacing.lg) }}>
						<ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
							<View style={styles.sheetTitleRow}>
								<Text style={styles.sheetTitle}>Aracını seç</Text>
								{estimate.data ? (
									<Text style={styles.sheetSub}>
										{formatDistance(estimate.data.distanceMeters)} ·{" "}
										{formatDuration(estimate.data.durationSeconds)}
									</Text>
								) : null}
							</View>

							{error ? <Notice message={error} /> : null}

							{estimate.isLoading ? (
								<LoadingState message="Rota ve ücret hesaplanıyor…" />
							) : estimate.isError ? (
								<ErrorState
									message={errorMessage(estimate.error)}
									onRetry={() => estimate.refetch()}
								/>
							) : estimate.data ? (
								<View style={styles.tierList}>
									<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowChoices}>
										{categories.slice(0, DEMO ? categories.length : 1).map((item, i) => (
											<Pressable key={item.name} accessibilityRole="radio"
												accessibilityState={{ checked: selected.category === i }}
												onPress={() => setSelected(fleet.find(d => d.category === i)!)}
												style={[styles.choice, selected.category === i && styles.chosen]}>
												<View style={styles.tierNameRow}>
													<Ionicons name={item.icon} size={19} color={colors.accentBlue} />
													<Text style={styles.tierName}>{item.name}</Text>
												</View>
												<Text style={styles.tierDesc}>{item.seats} yolcu · {DEMO ? "₺" + demoFare(estimate.data!.fare, i) : estimate.data!.fare + " " + estimate.data!.currency}</Text>
											</Pressable>
										))}
									</ScrollView>
									{DEMO && <>
										<Text style={styles.tierName}>{selected.category === 2 ? "Motorlu scooter · Sürücünü seç" : "Sürücünü seç"}</Text>
										<ScrollView key={category.name} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowChoices}>
											{fleet.filter(d => d.category === selected.category).map(d => (
												<Pressable key={d.id} accessibilityRole="radio"
													accessibilityState={{ checked: selected.id === d.id }}
													onPress={() => setSelected(d)}
													style={[styles.choice, selected.id === d.id && styles.chosen]}>
													<Text style={styles.driverName}>{d.firstName} {d.lastName}</Text>
													<Text style={styles.tierDesc}>{d.vehicle.make} {d.vehicle.model} · {arrivalSeconds(d.id)} sn</Text>
													<Text style={styles.tierDesc}>{d.vehicle.color} · {d.vehicle.licensePlate}</Text>
												</Pressable>
											))}
										</ScrollView>
									</>}
								</View>
							) : null}

							{/* Payment Method Row */}
							<Pressable
								style={({ pressed }) => [styles.paymentRow, pressed && styles.pressed]}
								onPress={() => router.push("/payment/cards")}
							>
								<Ionicons name="card" size={20} color={colors.text} />
								<Text style={styles.paymentText}>
									{defaultCard
										? `${defaultCard.alias} •••• ${defaultCard.lastFour}`
										: buyerQuery.data
											? "Ödeme kartı ekle"
											: "Ödeme kartı tanımla"}
								</Text>
								<Ionicons name="chevron-forward" size={16} color={colors.subtle} />
							</Pressable>

						</ScrollView>
						<Button
							title={activeTripQuery.data ? "Aktif yolculuğu aç" : DEMO ? category.name + " çağır · ₺" + demoFare(estimate.data?.fare ?? 0, selected.category) : "rydrX çağır"}
							onPress={requestRide}
							loading={create.isPending}
							disabled={
								activeTripQuery.isLoading ||
								(!activeTripQuery.data && (estimate.isLoading || estimate.isError))
							}
						/>
					</BottomSheet>
				</View>
			</View>
		)
	}

	// Phase 1: Uber "Plan your ride" connected route picker
	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.planHeader}>
				<BackButton onPress={goBack} />
				<Text style={styles.planTitle}>Yolculuğunu planla</Text>
				<View style={styles.headerSpacer} />
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
				{error ? <Notice message={error} /> : null}

				{activeTripQuery.data ? (
					<Card>
						<View style={styles.rowBetween}>
							<Text style={styles.cardTitle}>Devam eden yolculuk</Text>
							<StatusPill status={activeTripQuery.data.status} />
						</View>
						<Text style={styles.muted}>
							Yeni araç çağırmadan önce yolculuğunu tamamla veya iptal et.
						</Text>
						<Button
							title="Aktif yolculuğu aç"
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

				{/* Uber Connected Pickup + Destination Card */}
				<View style={styles.routeInputCard}>
					<View style={styles.timelineCol}>
						<View style={styles.pickupDot} />
						<View style={styles.timelineBar} />
						<View style={styles.destSquare} />
					</View>

					<View style={styles.inputsCol}>
						{/* Pickup Row */}
						<Pressable
							style={styles.pickupField}
							onPress={() => {
								void selectCurrentPickup()
							}}
						>
							<Text style={styles.inputLabel}>ALIŞ</Text>
							<Text style={styles.pickupValue} numberOfLines={1}>
								{currentLocation.status === "loading"
									? "Konum bulunuyor…"
									: pickup
										? pickup.label
										: "Mevcut konumu kullan"}
							</Text>
						</Pressable>

						<View style={styles.inputDivider} />

						{/* Destination Search Input */}
						<View style={styles.destField}>
							<Text style={styles.inputLabel}>NEREYE?</Text>
							<View style={styles.destInputRow}>
								<TextInput
									placeholder={DEMO ? "Edirne’de yer ara" : "Adres veya yer ara"}
									placeholderTextColor={colors.subtle}
									value={destinationQuery}
									onChangeText={setDestinationQuery}
									autoCorrect={false}
									autoFocus
									style={styles.destInput}
								/>
								{destinationQuery.length > 0 ? (
									<Pressable
										hitSlop={8}
										onPress={() => setDestinationQuery("")}
									>
										<Ionicons name="close-circle" size={18} color={colors.subtle} />
									</Pressable>
								) : null}
							</View>
						</View>
					</View>
				</View>

				{/* Quick Pickup Actions */}
				<View style={styles.quickActionRow}>
					<Pressable
						style={({ pressed }) => [styles.chipBtn, pressed && styles.pressed]}
						onPress={selectCurrentPickup}
					>
						<Ionicons name="locate" size={15} color={colors.text} />
						<Text style={styles.chipBtnText}>
							{currentLocation.status === "loading" ? "Konum bulunuyor…" : "Konumum"}
						</Text>
					</Pressable>

					<Pressable
						style={({ pressed }) => [styles.chipBtn, pressed && styles.pressed]}
						onPress={() => setShowManualPickup((v) => !v)}
					>
						<Ionicons name="pin-outline" size={15} color={colors.text} />
						<Text style={styles.chipBtnText}>
							{showManualPickup ? "Koordinatları gizle" : "Koordinat gir"}
						</Text>
					</Pressable>
				</View>

				{currentLocation.error ? <Notice message={currentLocation.error} /> : null}

				{showManualPickup ? (
					<Card>
						<Text style={styles.cardTitle}>Alış noktası koordinatları</Text>
						<View style={styles.manualRow}>
							<TextField
								containerStyle={styles.manualInput}
								placeholder="Enlem (ör. 41.0082)"
								value={manualLatitude}
								onChangeText={setManualLatitude}
								keyboardType="numeric"
							/>
							<TextField
								containerStyle={styles.manualInput}
								placeholder="Boylam (ör. 28.9784)"
								value={manualLongitude}
								onChangeText={setManualLongitude}
								keyboardType="numeric"
							/>
						</View>
						<Button
							title="Alış noktasını belirle"
							variant="secondary"
							size="sm"
							onPress={setManualPickup}
						/>
					</Card>
				) : null}

				{/* Search Results */}
				{search.isFetching ? (
					<View style={styles.searching}>
						<ActivityIndicator size="small" color={colors.text} />
						<Text style={styles.muted}>Adresler aranıyor…</Text>
					</View>
				) : null}

				{search.isError ? <Notice message={errorMessage(search.error)} /> : null}

				{search.data && search.data.length > 0 ? (
					<View style={styles.resultsList}>
						{search.data.map((place) => {
							const { primary, secondary } = splitPlaceName(place.displayName)
							return (
								<Pressable
									key={place.placeId}
									accessibilityRole="button"
									style={({ pressed }) => [
										styles.resultRow,
										pressed && styles.resultPressed
									]}
									onPress={() => {
										if (!pickup) {
											setError("Önce alış noktasını seç.")
											return
										}
										setDestination(place)
										setError(null)
									}}
								>
									<View style={styles.resultIcon}>
										<Ionicons name="location" size={18} color={colors.text} />
									</View>
									<View style={styles.resultTextWrap}>
										<Text style={styles.resultPrimary} numberOfLines={1}>
											{primary}
										</Text>
										{secondary ? (
											<Text style={styles.resultSecondary} numberOfLines={1}>
												{secondary}
											</Text>
										) : null}
									</View>
								</Pressable>
							)
						})}
					</View>
				) : destinationQuery.trim().length >= 3 && !search.isFetching ? (
					<Text style={styles.muted}>Sonuç bulunamadı “{destinationQuery}”.</Text>
				) : null}

				<Text style={styles.attribution}>{NOMINATIM_ATTRIBUTION}</Text>
			</KeyboardScreen>
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: colors.background
	},
	planHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: spacing.lg,
		paddingVertical: spacing.sm,
		borderBottomWidth: 1,
		borderBottomColor: colors.border
	},
	planTitle: {
		fontSize: 18,
		fontWeight: "700",
		color: colors.text
	},
	headerSpacer: {
		width: 44
	},
	container: {
		padding: spacing.lg,
		gap: spacing.md,
		paddingBottom: 48
	},
	routeInputCard: {
		flexDirection: "row",
		backgroundColor: colors.surfaceSubtle,
		borderRadius: radius.lg,
		padding: spacing.md,
		gap: spacing.md
	},
	timelineCol: {
		alignItems: "center",
		paddingVertical: 14
	},
	pickupDot: {
		width: 10,
		height: 10,
		borderRadius: 5,
		backgroundColor: colors.primary
	},
	timelineBar: {
		width: 2,
		flex: 1,
		minHeight: 28,
		backgroundColor: colors.subtle,
		marginVertical: 4
	},
	destSquare: {
		width: 10,
		height: 10,
		backgroundColor: colors.primary
	},
	inputsCol: {
		flex: 1,
		gap: 2
	},
	pickupField: {
		paddingVertical: 6,
		gap: 2
	},
	inputLabel: {
		fontSize: 10,
		fontWeight: "700",
		letterSpacing: 1,
		color: colors.subtle
	},
	pickupValue: {
		fontSize: 15,
		fontWeight: "600",
		color: colors.text
	},
	inputDivider: {
		height: 1,
		backgroundColor: colors.inputBorder,
		marginVertical: 4
	},
	destField: {
		paddingVertical: 6,
		gap: 2
	},
	destInputRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm
	},
	destInput: {
		flex: 1,
		fontSize: 16,
		fontWeight: "600",
		color: colors.text,
		paddingVertical: 2
	},
	quickActionRow: {
		flexWrap: "wrap",
		flexDirection: "row",
		gap: spacing.sm
	},
	chipBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		backgroundColor: colors.surfaceSubtle,
		paddingHorizontal: 14,
		paddingVertical: 9,
		borderRadius: radius.pill
	},
	chipBtnText: {
		fontSize: 13,
		fontWeight: "600",
		color: colors.text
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
		gap: spacing.sm,
		paddingVertical: spacing.sm
	},
	resultsList: {
		backgroundColor: colors.surface,
		borderRadius: radius.lg,
		borderWidth: 1,
		borderColor: colors.border,
		overflow: "hidden"
	},
	resultRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md,
		paddingHorizontal: spacing.md,
		paddingVertical: 14,
		borderBottomWidth: 1,
		borderBottomColor: colors.border
	},
	resultPressed: {
		backgroundColor: colors.surfaceMuted
	},
	resultIcon: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
	},
	resultTextWrap: {
		flex: 1,
		gap: 2
	},
	resultPrimary: {
		fontSize: 15,
		fontWeight: "600",
		color: colors.text
	},
	resultSecondary: {
		fontSize: 13,
		color: colors.muted
	},
	attribution: {
		fontSize: typography.caption,
		color: colors.subtle,
		textAlign: "center",
		marginTop: spacing.xs
	},
	cardTitle: {
		fontSize: typography.subheading,
		fontWeight: "700",
		color: colors.text
	},
	muted: {
		fontSize: typography.body,
		color: colors.muted
	},
	rowBetween: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: spacing.md
	},
	// Phase 2 Map + Sheet styles
	mapRoot: {
		flex: 1,
		backgroundColor: colors.mapCanvas
	},
	floatingTopBar: {
		position: "absolute",
		left: spacing.lg,
		right: spacing.lg,
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm
	},
	routeChip: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: spacing.sm,
		backgroundColor: colors.surface,
		borderRadius: radius.pill,
		paddingHorizontal: 16,
		paddingVertical: 11,
		borderWidth: 1,
		borderColor: colors.border,
		...shadows.floating
	},
	routeChipText: {
		flex: 1,
		fontSize: 13,
		fontWeight: "700",
		color: colors.text
	},
	bottomSheetWrap: {
		maxHeight: "72%",
		position: "absolute",
		left: 0,
		right: 0,
		bottom: 0
	},
	sheetTitleRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "baseline"
	},
	sheetTitle: {
		fontSize: 20,
		fontWeight: "800",
		color: colors.text,
		letterSpacing: -0.4
	},
	sheetSub: {
		fontSize: 13,
		fontWeight: "600",
		color: colors.muted
	},
	tierList: {
		gap: spacing.sm
	},
	rowChoices: { gap: spacing.sm },
	choice: {
		borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: spacing.md,
		paddingVertical: spacing.sm, gap: 4, borderRadius: radius.md, minWidth: 115
	},
	chosen: { borderColor: colors.accentBlue, backgroundColor: colors.accentBlueSoft },
	driverName: { fontSize: 15, fontWeight: "700", color: colors.text },
	tierNameRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm
	},
	tierName: {
		fontSize: 17,
		fontWeight: "800",
		color: colors.text
	},
	tierDesc: {
		fontSize: 12,
		color: colors.muted
	},
	paymentRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm,
		paddingVertical: 10,
		paddingHorizontal: spacing.sm,
		borderTopWidth: 1,
		borderTopColor: colors.border
	},
	paymentText: {
		flex: 1,
		fontSize: 14,
		fontWeight: "600",
		color: colors.text
	},
	pressed: {
		opacity: 0.72
	}
})

import { arrivalSeconds, categories, driverFor } from "@/lib/fleet"
import { useCustomerRatings } from "@/features/ratings/queries"
import { DEMO, placeName } from "@/lib/demo"
import { UberMapView } from "@/components/map/UberMapView"
import { BackButton } from "@/components/ui/BackButton"
import { BottomSheet } from "@/components/ui/BottomSheet"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { Notice } from "@/components/ui/Notice"
import { ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useSession } from "@/contexts/SessionContext"
import { DriverCard } from "@/features/driver/DriverCard"
import { useDriver } from "@/features/driver/queries"
import { useTripPayment } from "@/features/payment/queries"
import {
	useTripLocation,
	type DriverLocationEvent
} from "@/features/realtime/hooks"
import { arriveAtPickup, completeTrip, getTripRoute, startTrip } from "@/features/trips/api"
import {
	tripKeys,
	useCancelTrip,
	useRiderSummary,
	useTrip
} from "@/features/trips/queries"
import { confirmAction } from "@/lib/confirm"
import { errorMessage } from "@/lib/errors"
import { distanceMeters, formatDistance } from "@/lib/geo"
import { colors, radius, shadows, spacing, typography } from "@/theme/tokens"
import type { TripStatus } from "@/types/trip"
import { Ionicons } from "@expo/vector-icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { router, useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import {
	ActivityIndicator,
	Linking,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"

const CANCELLABLE: TripStatus[] = [
	"REQUESTED",
	"DRIVER_ASSIGNED",
	"DRIVER_ARRIVED"
]

function formatDate(value: string | null): string {
	if (!value) {
		return "—"
	}

	return new Date(value).toLocaleString("tr-TR", {
		day: "2-digit",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit"
	})
}

function statusHeadline(status: TripStatus, isDriverView: boolean): string {
	switch (status) {
		case "REQUESTED":
			return "Sürücü aranıyor"
		case "DRIVER_ASSIGNED":
			return isDriverView ? "Alış noktasına git" : "Sürücün yolda"
		case "DRIVER_ARRIVED":
			return isDriverView ? "Yolcu bekleniyor" : "Sürücün geldi"
		case "IN_PROGRESS":
			return isDriverView ? "Yolculuk devam ediyor" : "Varış noktasına gidiyorsun"
		case "COMPLETED":
			return "Hedefine ulaştın"
		case "CANCELLED":
			return "Yolculuk iptal edildi"
		case "NO_DRIVER_AVAILABLE":
			return "Uygun sürücü bulunamadı"
	}
}

export default function TripDetailScreen() {
	const insets = useSafeAreaInsets()
	const { id } = useLocalSearchParams<{ id: string }>()
	const { isDriver, refreshProfile } = useSession()
	const queryClient = useQueryClient()
	const tripQuery = useTrip(id)
	const cancelTrip = useCancelTrip()
	const [actionError, setActionError] = useState<string | null>(null)
	const [driverLocation, setDriverLocation] = useState<DriverLocationEvent | null>(null)

	const trip = tripQuery.data
	const selected = DEMO ? driverFor(trip?.driverId) : undefined
	const review = useCustomerRatings(!isDriver && trip?.status === "COMPLETED").data?.find(r => r.tripId === trip?.id)
	const isDriverView = isDriver
	const riderQuery = useRiderSummary(id, isDriverView)
	const driverQuery = useDriver(isDriverView ? undefined : (trip?.driverId ?? undefined))
	const paymentQuery = useTripPayment(
		trip?.id,
		Boolean(!isDriverView && trip?.status === "COMPLETED")
	)
	const routeQuery = useQuery({
		queryKey: [
			"trip",
			"route",
			trip?.id,
			trip?.pickupLatitude,
			trip?.pickupLongitude,
			trip?.destinationLatitude,
			trip?.destinationLongitude
		],
		queryFn: () =>
			getTripRoute({
				pickupLatitude: trip!.pickupLatitude,
				pickupLongitude: trip!.pickupLongitude,
				destinationLatitude: trip!.destinationLatitude,
				destinationLongitude: trip!.destinationLongitude
			}),
		enabled: Boolean(trip),
		staleTime: 300_000,
		retry: 0
	})

	const trackingEnabled = Boolean(
		!isDriverView &&
			trip &&
			["DRIVER_ASSIGNED", "DRIVER_ARRIVED", "IN_PROGRESS"].includes(trip.status)
	)

	async function refreshTripState() {
		await queryClient.invalidateQueries({ queryKey: tripKeys.all })
		await refreshProfile()
	}

	const arrive = useMutation({
		mutationFn: arriveAtPickup,
		onSuccess: refreshTripState,
		onError: (error) => setActionError(errorMessage(error))
	})
	const start = useMutation({
		mutationFn: startTrip,
		onSuccess: refreshTripState,
		onError: (error) => setActionError(errorMessage(error))
	})
	const complete = useMutation({
		mutationFn: completeTrip,
		onSuccess: refreshTripState,
		onError: (error) => setActionError(errorMessage(error))
	})

	function goBack() {
		if (router.canGoBack()) {
			router.back()
		} else {
			router.replace("/")
		}
	}

	function openMaps(latitude: number, longitude: number) {
		void Linking.openURL(
			`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
		)
	}

	useTripLocation(trip?.id, setDriverLocation, trackingEnabled && !DEMO)

	useEffect(() => {
		if (!DEMO || !trip || isDriverView) return
		if (trip.status === "COMPLETED") {
			void queryClient.invalidateQueries({ queryKey: ["trips", "history"] })
			void queryClient.invalidateQueries({ queryKey: ["payments", "list"] })
			return
		}
		if (!trackingEnabled) return
		const update = () => {
			const seconds = (Date.now() - Date.parse(trip.createdAt)) / 1000
			const car = driverFor(trip.driverId)
			const approach = Math.max(0, 1 - seconds / arrivalSeconds(trip.driverId))
			const fraction = trip.startedAt ? Math.min(1, Math.max(0, (Date.now() - Date.parse(trip.startedAt)) / 20000)) : 0
			setDriverLocation({
				driverId: trip.driverId!, activeTripId: trip.id, speed: null, bearing: null,
				timestamp: new Date().toISOString(),
				latitude: trip.pickupLatitude + approach * (car?.x ?? 0) +
					Math.max(0, fraction * 2 - 1) * (trip.destinationLatitude - trip.pickupLatitude),
				longitude: trip.pickupLongitude + approach * (car?.y ?? 0) +
					fraction * (trip.destinationLongitude - trip.pickupLongitude)
			})
		}
		update()
		const timer = setInterval(update, 500)
		return () => clearInterval(timer)
	}, [trip, trackingEnabled, isDriverView, queryClient])

	const driverDistance =
		trip && driverLocation
			? distanceMeters(driverLocation, {
					latitude:
						trip.status === "IN_PROGRESS"
							? trip.destinationLatitude
							: trip.pickupLatitude,
					longitude:
						trip.status === "IN_PROGRESS"
							? trip.destinationLongitude
							: trip.pickupLongitude
				})
			: null

	async function handleCancel() {
		if (!trip) {
			return
		}

		const confirmed = await confirmAction(
			"Yolculuğu iptal et",
			"Yolculuğu iptal etmek istediğine emin misin?",
			"Yolculuğu iptal et",
			true
		)

		if (!confirmed) {
			return
		}

		setActionError(null)

		try {
			await cancelTrip.mutateAsync(trip.id)
			goBack()
		} catch (error) {
			setActionError(errorMessage(error))
		}
	}

	if (tripQuery.isLoading) {
		return (
			<SafeAreaView style={styles.loadingRoot}>
				<View style={styles.loadingTop}>
					<BackButton onPress={goBack} />
				</View>
				<LoadingState message="Yolculuk yükleniyor…" />
			</SafeAreaView>
		)
	}

	if (tripQuery.isError || !trip) {
		return (
			<SafeAreaView style={styles.loadingRoot}>
				<View style={styles.loadingTop}>
					<BackButton onPress={goBack} />
				</View>
				<ErrorState
					message={tripQuery.isError ? errorMessage(tripQuery.error) : "Yolculuk bulunamadı."}
					onRetry={() => tripQuery.refetch()}
				/>
			</SafeAreaView>
		)
	}

	const distanceLabel = driverDistance !== null ? formatDistance(driverDistance) : null

	return (
		<View style={styles.root}>
			{/* Live Full-Screen Uber Map */}
			<UberMapView
				pickup={{
					latitude: trip.pickupLatitude,
					longitude: trip.pickupLongitude,
					label: "Alış"
				}}
				destination={{
					latitude: trip.destinationLatitude,
					longitude: trip.destinationLongitude,
					label: "Varış"
				}}
				driverLocation={
					trackingEnabled && driverLocation
						? {
								latitude: driverLocation.latitude,
								longitude: driverLocation.longitude,
								bearing: driverLocation.bearing,
								etaText: distanceLabel
							}
						: null
				}
				routeCoordinates={routeQuery.data?.geometry.coordinates ?? null}
				scooter={selected?.category === 2}
				showOnlineRadar={trip.status === "REQUESTED"}
				topInset={insets.top + 60}
				bottomInset={340}
			/>

			{/* Floating Header */}
			<View style={[styles.floatingHeader, { top: insets.top + 12 }]} pointerEvents="box-none">
				<BackButton floating onPress={goBack} />
				<View style={styles.statusTopPill}>
					<StatusPill status={trip.status} />
					<Text style={styles.tripShortId}>#{trip.id.slice(0, 8)}</Text>
				</View>
				<Pressable
					accessibilityRole="button"
					accessibilityLabel="Yolculuğu yenile"
					style={({ pressed }) => [styles.refreshBtn, pressed && styles.pressed]}
					onPress={() => {
						void tripQuery.refetch()
					}}
				>
					<Ionicons name="refresh" size={18} color={colors.text} />
				</Pressable>
			</View>

			{/* Bottom Sheet Details */}
			<View style={styles.sheetContainer}>
				<BottomSheet style={styles.sheet}>
					<ScrollView
						showsVerticalScrollIndicator={false}
						contentContainerStyle={styles.sheetContent}
					>
						<View style={styles.headlineRow}>
							<View style={styles.headlineCol}>
								<Text style={styles.headline}>
									{statusHeadline(trip.status, isDriverView)}
								</Text>
								{trackingEnabled ? (
									<Text style={styles.subHeadline}>
										{distanceLabel
											? trip.status === "IN_PROGRESS"
												? `${distanceLabel} kaldı`
												: `Sürücün ${distanceLabel} uzakta`
											: "Konum sinyali bekleniyor…"}
									</Text>
								) : (
									<Text style={styles.subHeadline}>
										Oluşturuldu {formatDate(trip.createdAt)}
									</Text>
								)}
							</View>
							<Text style={styles.fareBig}>{Number(trip.fare).toFixed(2)} ₺</Text>
						</View>

						{actionError ? <Notice message={actionError} /> : null}

						{/* Matching Loader */}
						{!isDriverView && trip.status === "REQUESTED" ? (
							<View style={styles.matchingBox}>
								<ActivityIndicator size="small" color={colors.accentBlue} />
								<Text style={styles.matchingText}>
									Yakındaki sürücülere istek gönderiliyor…
								</Text>
							</View>
						) : null}

						{selected && !isDriverView && (
							<View style={styles.progressPanel}>
								<Text style={styles.cardLabel}>{categories[selected.category].name} · {selected.firstName} {selected.lastName} · {selected.vehicle.licensePlate}</Text>
								{trip.status !== "CANCELLED" && <View style={styles.steps}>
									{["Sürücü yolda", "Geldi", "Yolculuk", "Varış"].map((title, index) => {
										const step = ["DRIVER_ASSIGNED", "DRIVER_ARRIVED", "IN_PROGRESS", "COMPLETED"].indexOf(trip.status)
										return <View key={title} style={[styles.step, index <= step && styles.reached]}>
											<Text style={styles.stepLabel}>{title}</Text>
										</View>
									})}
								</View>}
								{trip.status === "DRIVER_ARRIVED" && <Button
									title={selected.category === 2 ? "Scooter’a bindim" : "Araca bindim"}
									onPress={() => start.mutate(trip.id)} loading={start.isPending} />}
								{trip.status === "IN_PROGRESS" && <Button
									title="Hedefe ulaştım" variant="secondary"
									onPress={() => complete.mutate(trip.id)} loading={complete.isPending} />}
							</View>
						)}
						{!isDriverView && trip.status === "COMPLETED" && (
							<>
								{review?.comment && <Card>
									<Text style={styles.cardLabel}>Yorumun</Text>
									{review.comment && <Text style={styles.subHeadline}>{review.comment}</Text>}
								</Card>}
								{DEMO && <Button title={review ? "Yorumu düzenle" : "Yorum yaz"}
									icon="chatbubble-outline" onPress={() => router.push({ pathname: "/rating/[tripId]", params: { tripId: trip.id } })} />}
							</>
						)}

						{/* Rider View: Driver Card */}
						{!isDriverView && trip.driverId ? (
							driverQuery.isLoading ? (
								<Card>
									<LoadingState message="Sürücü bilgileri yükleniyor…" />
								</Card>
							) : driverQuery.isError ? (
								<Card>
									<Notice message={errorMessage(driverQuery.error)} />
									<Button
										title="Tekrar dene"
										variant="secondary"
										size="sm"
										onPress={() => driverQuery.refetch()}
										loading={driverQuery.isRefetching}
									/>
								</Card>
							) : driverQuery.data ? (
								<DriverCard driver={driverQuery.data} />
							) : null
						) : null}

						{/* Rider View: Completed Payment & Rate */}
						{!isDriverView && trip.status === "COMPLETED" ? (
							<>
								<Card>
									<View style={styles.rowBetween}>
										<Text style={styles.cardLabel}>ÖDEME</Text>
										{paymentQuery.data ? (
											<StatusPill status={paymentQuery.data.status} />
										) : null}
									</View>
									{paymentQuery.isLoading ? (
										<LoadingState message="Ödeme kontrol ediliyor…" />
									) : paymentQuery.isError ? (
										<ErrorState
											message={errorMessage(paymentQuery.error)}
											onRetry={() => paymentQuery.refetch()}
										/>
									) : paymentQuery.data ? (
										<>
											<Text style={styles.paymentAmount}>
												{paymentQuery.data.amount === null
													? "—"
													: `${Number(paymentQuery.data.amount).toFixed(2)} ${paymentQuery.data.currency}`}
											</Text>
											{paymentQuery.data.status === "PENDING" ? (
												<Text style={styles.muted}>
													Ödeme işleniyor. Tekrar kontrol etmek için yenile.
												</Text>
											) : null}
											{paymentQuery.data.status === "FAILED" &&
											paymentQuery.data.errorMessage ? (
												<Notice message={paymentQuery.data.errorMessage} />
											) : null}
											<Button
												title="Ödeme durumunu yenile"
												variant="secondary"
												size="sm"
												onPress={() => paymentQuery.refetch()}
												loading={paymentQuery.isRefetching}
											/>
										</>
									) : (
										<>
											<Text style={styles.muted}>
												Ödeme kaydı hazırlanıyor.
											</Text>
											<Button
												title="Ödeme durumunu yenile"
												variant="secondary"
												size="sm"
												onPress={() => paymentQuery.refetch()}
												loading={paymentQuery.isRefetching}
											/>
										</>
									)}
								</Card>
							</>
						) : null}

						{/* Driver View: Rider Info + Navigation + Lifecycle Actions */}
						{isDriverView && trip.status === "COMPLETED" ? (
							<Card>
								<Text style={styles.cardTitle}>Sürüş tamamlandı</Text>
								<Text style={styles.muted}>Brüt sürüş ücreti · ₺{Number(trip.fare).toFixed(2)}</Text>
								<Button title="Kazançlarım" icon="wallet" onPress={() => router.navigate("/trips")} />
								<Button title="Sürücü paneline dön" variant="secondary" onPress={() => router.navigate("/")} />
							</Card>
						) : isDriverView ? (
							<>
								<Card>
									<Text style={styles.cardLabel}>YOLCU</Text>
									{riderQuery.isLoading ? (
										<LoadingState message="Yolcu bilgileri yükleniyor…" />
									) : riderQuery.isError ? (
										<Notice message={errorMessage(riderQuery.error)} />
									) : riderQuery.data ? (
										<View style={styles.rowBetween}>
											<View style={styles.riderInfo}>
												<Text style={styles.cardTitle}>
													{riderQuery.data.firstName} {riderQuery.data.lastName}
												</Text>
												<Text style={styles.muted}>
													{riderQuery.data.countryCode}{" "}
													{riderQuery.data.phoneNumber}
												</Text>
											</View>
											<Pressable
												disabled={DEMO}
												style={({ pressed }) => [
													styles.callCircle,
													pressed && styles.pressed
												]}
												onPress={() => {
													const dial =
														`${riderQuery.data!.countryCode}${riderQuery.data!.phoneNumber}`.replace(
															/[^\d+]/g,
															""
														)
													void Linking.openURL(`tel:${dial}`).catch(() => {})
												}}
											>
												<Ionicons name="call" size={18} color={DEMO ? colors.subtle : colors.text} />
											</Pressable>
										</View>
									) : null}
								</Card>

								<View style={styles.navButtonsRow}>
									<Button
										title="Alışa git"
										icon="navigate-outline"
										variant="secondary"
										size="sm"
										style={styles.flex}
										onPress={() =>
											openMaps(trip.pickupLatitude, trip.pickupLongitude)
										}
									/>
									<Button
										title="Hedefe git"
										icon="flag-outline"
										variant="secondary"
										size="sm"
										style={styles.flex}
										onPress={() =>
											openMaps(
												trip.destinationLatitude,
												trip.destinationLongitude
											)
										}
									/>
								</View>

								{trip.status === "DRIVER_ASSIGNED" ? (
									<Button
										title="Geldim"
										icon="location"
										variant="blue"
										loading={arrive.isPending}
										onPress={() => arrive.mutate(trip.id)}
									/>
								) : trip.status === "DRIVER_ARRIVED" ? (
									<Button
										title="Yolculuğu başlat"
										icon="play"
										variant="blue"
										loading={start.isPending}
										onPress={() => start.mutate(trip.id)}
									/>
								) : trip.status === "IN_PROGRESS" ? (
									<Button
										title="Yolculuğu bitir"
										icon="checkmark-circle"
										loading={complete.isPending}
										onPress={() => complete.mutate(trip.id)}
									/>
								) : null}
							</>
						) : null}

						{/* Route Coordinates & Timestamps */}
						<Card>
							<View style={styles.locationRow}>
								<View style={styles.dotStart} />
								<View style={styles.locationText}>
									<Text style={styles.cardLabel}>ALIŞ</Text>
									<Text style={styles.coordinate}>
										{placeName(trip.pickupLatitude, trip.pickupLongitude)}
									</Text>
								</View>
							</View>
							<View style={styles.divider} />
							<View style={styles.locationRow}>
								<View style={styles.dotEnd} />
								<View style={styles.locationText}>
									<Text style={styles.cardLabel}>VARIŞ</Text>
									<Text style={styles.coordinate}>
										{placeName(trip.destinationLatitude, trip.destinationLongitude)}
									</Text>
								</View>
							</View>

							{(trip.startedAt || trip.completedAt || trip.cancelledAt) ? (
								<View style={styles.timestamps}>
									{trip.startedAt ? (
										<View style={styles.metaRow}>
											<Text style={styles.metaLabel}>Başlangıç</Text>
											<Text style={styles.metaValue}>
												{formatDate(trip.startedAt)}
											</Text>
										</View>
									) : null}
									{trip.completedAt ? (
										<View style={styles.metaRow}>
											<Text style={styles.metaLabel}>Bitiş</Text>
											<Text style={styles.metaValue}>
												{formatDate(trip.completedAt)}
											</Text>
										</View>
									) : null}
									{trip.cancelledAt ? (
										<View style={styles.metaRow}>
											<Text style={styles.metaLabel}>İptal</Text>
											<Text style={styles.metaValue}>
												{formatDate(trip.cancelledAt)}
											</Text>
										</View>
									) : null}
								</View>
							) : null}
						</Card>

						{!isDriverView && CANCELLABLE.includes(trip.status) ? (
							<Button
								title="Yolculuğu iptal et"
								icon="close-circle-outline"
								variant="danger"
								loading={cancelTrip.isPending}
								onPress={handleCancel}
							/>
						) : null}
					</ScrollView>
				</BottomSheet>
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	progressPanel: { gap: spacing.md },
	steps: { flexDirection: "row", gap: 4 },
	step: { flex: 1, borderTopWidth: 4, borderColor: colors.border, paddingTop: 5 },
	reached: { borderColor: colors.accentBlue },
	stepLabel: { fontSize: 11, fontWeight: "600", color: colors.text },
	root: {
		flex: 1,
		backgroundColor: colors.mapCanvas
	},
	loadingRoot: {
		flex: 1,
		backgroundColor: colors.background
	},
	loadingTop: {
		paddingHorizontal: spacing.xl,
		paddingTop: spacing.sm
	},
	floatingHeader: {
		position: "absolute",
		left: spacing.lg,
		right: spacing.lg,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: spacing.sm
	},
	statusTopPill: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm,
		backgroundColor: colors.surface,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: radius.pill,
		borderWidth: 1,
		borderColor: colors.border,
		...shadows.floating
	},
	tripShortId: {
		fontSize: 12,
		fontWeight: "700",
		color: colors.muted,
		paddingRight: 4
	},
	refreshBtn: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: colors.surface,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 1,
		borderColor: colors.border,
		...shadows.floating
	},
	pressed: {
		opacity: 0.72
	},
	sheetContainer: {
		position: "absolute",
		left: 0,
		right: 0,
		bottom: 0,
		maxHeight: "62%"
	},
	sheet: {
		paddingBottom: spacing.xl
	},
	sheetContent: {
		gap: spacing.md,
		paddingBottom: spacing.md
	},
	headlineRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "flex-start",
		gap: spacing.md
	},
	headlineCol: {
		flex: 1,
		gap: 2
	},
	headline: {
		fontSize: 22,
		fontWeight: "800",
		letterSpacing: -0.5,
		color: colors.text
	},
	subHeadline: {
		fontSize: 13,
		fontWeight: "600",
		color: colors.muted
	},
	fareBig: {
		fontSize: 20,
		fontWeight: "800",
		color: colors.text
	},
	matchingBox: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md,
		backgroundColor: colors.accentBlueSoft,
		padding: spacing.md,
		borderRadius: radius.md
	},
	matchingText: {
		flex: 1,
		fontSize: 13,
		fontWeight: "600",
		color: colors.accentBlue
	},
	cardLabel: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.2,
		color: colors.subtle
	},
	cardTitle: {
		fontSize: 17,
		fontWeight: "700",
		color: colors.text
	},
	rowBetween: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: spacing.sm
	},
	paymentAmount: {
		fontSize: 22,
		fontWeight: "800",
		color: colors.text
	},
	muted: {
		fontSize: typography.label,
		lineHeight: 19,
		color: colors.muted
	},
	riderInfo: {
		flex: 1,
		gap: 2
	},
	callCircle: {
		width: 42,
		height: 42,
		borderRadius: 21,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
	},
	navButtonsRow: {
		flexDirection: "row",
		gap: spacing.sm
	},
	flex: {
		flex: 1
	},
	locationRow: {
		flexDirection: "row",
		gap: spacing.md,
		alignItems: "center"
	},
	locationText: {
		flex: 1,
		gap: 2
	},
	dotStart: {
		width: 10,
		height: 10,
		borderRadius: 5,
		backgroundColor: colors.primary
	},
	dotEnd: {
		width: 10,
		height: 10,
		backgroundColor: colors.primary
	},
	divider: {
		height: 1,
		backgroundColor: colors.border,
		marginVertical: 2,
		marginLeft: 22
	},
	coordinate: {
		fontSize: typography.body,
		fontWeight: "600",
		color: colors.text
	},
	timestamps: {
		gap: 6,
		paddingTop: spacing.sm,
		borderTopWidth: 1,
		borderTopColor: colors.border
	},
	metaRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		gap: spacing.md
	},
	metaLabel: {
		fontSize: typography.label,
		color: colors.subtle
	},
	metaValue: {
		fontSize: typography.label,
		fontWeight: "600",
		color: colors.text
	}
})

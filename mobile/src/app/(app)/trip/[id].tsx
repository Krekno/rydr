import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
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
import { arriveAtPickup, completeTrip, startTrip } from "@/features/trips/api"
import {
	tripKeys,
	useCancelTrip,
	useRiderSummary,
	useTrip
} from "@/features/trips/queries"
import { confirmAction } from "@/lib/confirm"
import { errorMessage } from "@/lib/errors"
import { distanceMeters, formatDistance } from "@/lib/geo"
import { Ionicons } from "@expo/vector-icons"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import {
	ActivityIndicator,
	Linking,
	ScrollView,
	StyleSheet,
	Text,
	View
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { colors, radius, spacing, typography } from "@/theme/tokens"
import type { TripStatus } from "@/types/trip"

const CANCELLABLE: TripStatus[] = [
	"REQUESTED",
	"DRIVER_ASSIGNED",
	"DRIVER_ARRIVED"
]

function formatDate(value: string | null): string {
	if (!value) {
		return "—"
	}

	return new Date(value).toLocaleString(undefined, {
		day: "2-digit",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit"
	})
}

function formatCoordinate(value: number): string {
	return value.toFixed(5)
}

export default function TripDetailScreen() {
	const { id } = useLocalSearchParams<{ id: string }>()
	const { user, driverProfile, refreshProfile } = useSession()
	const queryClient = useQueryClient()
	const tripQuery = useTrip(id)
	const cancelTrip = useCancelTrip()
	const [actionError, setActionError] = useState<string | null>(null)
	const [driverLocation, setDriverLocation] = useState<DriverLocationEvent | null>(null)

	const trip = tripQuery.data
	const isDriverView = Boolean(
		driverProfile && user && trip && trip.driverId === user.id
	)
	const riderQuery = useRiderSummary(id, isDriverView)
	const driverQuery = useDriver(isDriverView ? undefined : (trip?.driverId ?? undefined))
	const paymentQuery = useTripPayment(
		trip?.id,
		Boolean(!isDriverView && trip?.status === "COMPLETED")
	)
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
			router.replace(driverProfile ? "/driver" : "/")
		}
	}

	function openMaps(latitude: number, longitude: number) {
		void Linking.openURL(
			`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
		)
	}

	useTripLocation(trip?.id, setDriverLocation, trackingEnabled)

	const driverDistance =
		trip && driverLocation
			? distanceMeters(driverLocation, {
					latitude: trip.pickupLatitude,
					longitude: trip.pickupLongitude
				})
			: null

	async function handleCancel() {
		if (!trip) {
			return
		}

		const confirmed = await confirmAction(
			"Cancel trip",
			"Are you sure you want to cancel this trip?",
			"Cancel trip",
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

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<Button title="Back" variant="ghost" onPress={goBack} />
			</View>

			{tripQuery.isLoading ? (
				<LoadingState message="Loading trip…" />
			) : tripQuery.isError || !trip ? (
				<ErrorState
					message={tripQuery.isError ? errorMessage(tripQuery.error) : "Trip not found."}
					onRetry={() => tripQuery.refetch()}
				/>
			) : (
				<ScrollView contentContainerStyle={styles.container}>
					<View style={styles.titleRow}>
						<View style={styles.titleBlock}>
							<Text style={styles.eyebrow}>TRIP</Text>
							<Text style={styles.title}>{trip.id.slice(0, 8)}</Text>
						</View>
						<StatusPill status={trip.status} />
					</View>

					{actionError ? <Text style={styles.error}>{actionError}</Text> : null}

					{!isDriverView && trip.driverId ? (
						driverQuery.isLoading ? (
							<Card>
								<LoadingState message="Loading driver…" />
							</Card>
						) : driverQuery.isError ? (
							<Card>
								<Text style={styles.cardTitle}>Driver details</Text>
								<Text style={styles.error}>
									{errorMessage(driverQuery.error)}
								</Text>
								<Button
									title="Retry"
									variant="secondary"
									onPress={() => driverQuery.refetch()}
									loading={driverQuery.isRefetching}
								/>
							</Card>
						) : driverQuery.data ? (
							<DriverCard driver={driverQuery.data} />
						) : null
					) : null}

					<Card>
						<Text style={styles.cardLabel}>FARE</Text>
						<Text style={styles.fare}>{Number(trip.fare).toFixed(2)} TRY</Text>
						<Text style={styles.muted}>Created {formatDate(trip.createdAt)}</Text>
					</Card>

					{!isDriverView && trip.status === "COMPLETED" ? (
						<Card>
							<Text style={styles.cardLabel}>PAYMENT</Text>
							{paymentQuery.isLoading ? (
								<LoadingState message="Loading payment…" />
							) : paymentQuery.isError ? (
								<ErrorState
									message={errorMessage(paymentQuery.error)}
									onRetry={() => paymentQuery.refetch()}
								/>
							) : paymentQuery.data ? (
								<>
									<View style={styles.metaRow}>
										<StatusPill status={paymentQuery.data.status} />
										<Text style={styles.paymentAmount}>
											{paymentQuery.data.amount === null
												? "—"
												: `${Number(paymentQuery.data.amount).toFixed(2)} ${paymentQuery.data.currency}`}
										</Text>
									</View>
									{paymentQuery.data.status === "PENDING" ? (
										<Text style={styles.muted}>
											Payment is processing. Refresh to check again.
										</Text>
									) : null}
									{paymentQuery.data.status === "FAILED" &&
									paymentQuery.data.errorMessage ? (
										<Text style={styles.error}>
											{paymentQuery.data.errorMessage}
										</Text>
									) : null}
									<Button
										title="Refresh payment status"
										variant="secondary"
										onPress={() => paymentQuery.refetch()}
										loading={paymentQuery.isRefetching}
									/>
								</>
							) : (
								<>
									<Text style={styles.muted}>
										Payment has not been created yet.
									</Text>
									<Button
										title="Refresh payment status"
										variant="secondary"
										onPress={() => paymentQuery.refetch()}
										loading={paymentQuery.isRefetching}
									/>
								</>
							)}
						</Card>
					) : null}

					{!isDriverView && trip.status === "COMPLETED" ? (
						<Button
							title="Rate this trip"
							onPress={() =>
								router.push({
									pathname: "/rating/[tripId]",
									params: { tripId: trip.id }
								})
							}
						/>
					) : null}

					<Card>
						<View style={styles.locationRow}>
							<View style={[styles.dot, { backgroundColor: colors.accent }]} />
							<View style={styles.locationText}>
								<Text style={styles.cardLabel}>PICKUP</Text>
								<Text style={styles.coordinate}>
									{formatCoordinate(trip.pickupLatitude)},{" "}
									{formatCoordinate(trip.pickupLongitude)}
								</Text>
							</View>
						</View>
						<View style={styles.divider} />
						<View style={styles.locationRow}>
							<View style={[styles.dot, { backgroundColor: colors.text }]} />
							<View style={styles.locationText}>
								<Text style={styles.cardLabel}>DESTINATION</Text>
								<Text style={styles.coordinate}>
									{formatCoordinate(trip.destinationLatitude)},{" "}
									{formatCoordinate(trip.destinationLongitude)}
								</Text>
							</View>
						</View>
					</Card>

					<Card>
						<View style={styles.metaRow}>
							<Text style={styles.metaLabel}>Started</Text>
							<Text style={styles.metaValue}>{formatDate(trip.startedAt)}</Text>
						</View>
						<View style={styles.metaRow}>
							<Text style={styles.metaLabel}>Completed</Text>
							<Text style={styles.metaValue}>{formatDate(trip.completedAt)}</Text>
						</View>
						<View style={styles.metaRow}>
							<Text style={styles.metaLabel}>Cancelled</Text>
							<Text style={styles.metaValue}>{formatDate(trip.cancelledAt)}</Text>
						</View>
					</Card>

					{isDriverView ? (
						<>
							<Card>
								<Text style={styles.cardLabel}>RIDER</Text>
								{riderQuery.isLoading ? (
									<LoadingState message="Loading rider…" />
								) : riderQuery.isError ? (
									<Text style={styles.error}>
										{errorMessage(riderQuery.error)}
									</Text>
								) : riderQuery.data ? (
									<>
										<Text style={styles.cardTitle}>
											{riderQuery.data.firstName} {riderQuery.data.lastName}
										</Text>
										<Text style={styles.muted}>
											{riderQuery.data.countryCode} {riderQuery.data.phoneNumber}
										</Text>
									</>
								) : null}
							</Card>

							<Card>
								<Text style={styles.cardTitle}>Trip navigation</Text>
								<Button
									title="Open pickup in maps"
									variant="secondary"
									onPress={() =>
										openMaps(trip.pickupLatitude, trip.pickupLongitude)
									}
								/>
								<Button
									title="Open destination in maps"
									variant="secondary"
									onPress={() =>
										openMaps(
											trip.destinationLatitude,
											trip.destinationLongitude
										)
									}
								/>
							</Card>

							{trip.status === "DRIVER_ASSIGNED" ? (
								<Button
									title="I have arrived"
									loading={arrive.isPending}
									onPress={() => arrive.mutate(trip.id)}
								/>
							) : trip.status === "DRIVER_ARRIVED" ? (
								<Button
									title="Start trip"
									loading={start.isPending}
									onPress={() => start.mutate(trip.id)}
								/>
							) : trip.status === "IN_PROGRESS" ? (
								<Button
									title="Complete trip"
									loading={complete.isPending}
									onPress={() => complete.mutate(trip.id)}
								/>
							) : null}
						</>
					) : (
						<>
							{trip.status === "REQUESTED" ? (
								<Card>
									<View style={styles.trackingHeader}>
										<ActivityIndicator size="small" />
										<Text style={styles.cardTitle}>Finding a driver…</Text>
									</View>
									<Text style={styles.muted}>
										We are offering this trip to nearby drivers.
									</Text>
								</Card>
							) : null}

							<Card>
								<Ionicons
									name="navigate-outline"
									size={24}
									color={colors.accent}
								/>
								<Text style={styles.cardTitle}>Live tracking</Text>
								{trackingEnabled ? (
									<>
										<Text style={styles.trackingDistance}>
											{driverDistance !== null
												? `Driver is ${formatDistance(driverDistance)} away`
												: "Waiting for the driver's location…"}
										</Text>
										{driverLocation ? (
											<>
												<Text style={styles.muted}>
													{driverLocation.latitude.toFixed(5)},{" "}
													{driverLocation.longitude.toFixed(5)}
												</Text>
												<Text style={styles.muted}>
													Updated{" "}
													{new Date(
														driverLocation.timestamp
													).toLocaleTimeString()}
												</Text>
											</>
										) : null}
										<Text style={styles.caption}>
											The map marker will replace this view in the final map
											phase.
										</Text>
									</>
								) : (
									<Text style={styles.muted}>
										Live tracking is available while a driver is assigned and
										the trip is active.
									</Text>
								)}
							</Card>

							{CANCELLABLE.includes(trip.status) ? (
								<Button
									title="Cancel trip"
									variant="danger"
									loading={cancelTrip.isPending}
									onPress={handleCancel}
								/>
							) : null}
						</>
					)}
				</ScrollView>
			)}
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
		gap: spacing.lg
	},
	titleRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
	},
	titleBlock: {
		gap: spacing.xs
	},
	eyebrow: {
		fontSize: typography.caption,
		fontWeight: "700",
		letterSpacing: 2,
		color: colors.accent
	},
	title: {
		fontSize: 28,
		fontWeight: "700",
		color: colors.text
	},
	card: {
		backgroundColor: colors.surface,
		borderRadius: radius.xl,
		padding: spacing.xl,
		gap: spacing.sm,
		borderWidth: 1,
		borderColor: colors.border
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
	fare: {
		fontSize: 32,
		fontWeight: "700",
		color: colors.text
	},
	muted: {
		fontSize: typography.body,
		lineHeight: 21,
		color: colors.muted
	},
	locationRow: {
		flexDirection: "row",
		gap: spacing.md,
		alignItems: "center"
	},
	locationText: {
		flex: 1,
		gap: spacing.xs
	},
	dot: {
		width: 10,
		height: 10,
		borderRadius: 5
	},
	divider: {
		height: 1,
		backgroundColor: colors.border,
		marginVertical: spacing.sm,
		marginLeft: 22
	},
	coordinate: {
		fontSize: typography.body,
		fontWeight: "600",
		color: colors.text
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
	},
	error: {
		color: colors.danger,
		fontSize: typography.body
	},
	trackingHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm
	},
	trackingDistance: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	paymentAmount: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	caption: {
		fontSize: typography.caption,
		color: colors.subtle
	}
})

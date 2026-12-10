import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { StatusPill } from "@/components/ui/StatusPill"
import { useSession } from "@/contexts/SessionContext"
import { setDriverStatus } from "@/features/driver/api"
import { OfferCard } from "@/features/driver/OfferCard"
import { useDriverLocationPinger } from "@/features/driver/useDriverLocationPinger"
import { setDriverOffline } from "@/features/location/api"
import { useRealtime } from "@/features/realtime/RealtimeProvider"
import {
	useDriverOffers,
	type DriverOfferEvent
} from "@/features/realtime/hooks"
import { acceptOffer, rejectOffer } from "@/features/trips/api"
import { useActiveTrip, useCurrentOffer } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { Ionicons } from "@expo/vector-icons"
import * as Location from "expo-location"
import { router, useFocusEffect } from "expo-router"
import { useCallback, useEffect, useRef, useState } from "react"
import { ScrollView, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { colors, spacing, typography } from "@/theme/tokens"
import { useQueryClient } from "@tanstack/react-query"

export default function DriverScreen() {
	const { driverProfile, refreshProfile } = useSession()
	const realtime = useRealtime()
	const queryClient = useQueryClient()
	const activeTripQuery = useActiveTrip()
	const activeTrip = activeTripQuery.data ?? null
	const isOnline = Boolean(driverProfile && driverProfile.status !== "OFFLINE")
	const offerQuery = useCurrentOffer(Boolean(isOnline && !activeTrip))
	const [liveOffer, setLiveOffer] = useState<DriverOfferEvent | null>(null)
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const refreshProfileRef = useRef(refreshProfile)
	const refreshedAfterTrip = useRef(false)

	useEffect(() => {
		refreshProfileRef.current = refreshProfile
	}, [refreshProfile])

	useEffect(() => {
		if (driverProfile?.status !== "ON_TRIP" || activeTrip || activeTripQuery.isLoading) {
			if (driverProfile?.status !== "ON_TRIP" || activeTrip) {
				refreshedAfterTrip.current = false
			}
			return
		}

		if (refreshedAfterTrip.current) {
			return
		}

		refreshedAfterTrip.current = true
		const timer = setTimeout(() => {
			void refreshProfileRef.current()
		}, 2000)

		return () => clearTimeout(timer)
	}, [driverProfile?.status, activeTrip, activeTripQuery.isLoading])

	const pinger = useDriverLocationPinger({
		enabled: Boolean(isOnline),
		driverId: driverProfile?.userId,
		activeTripId: activeTrip?.id ?? null
	})

	useDriverOffers(
		(offer) => {
			setLiveOffer(offer)
		},
		Boolean(isOnline && !activeTrip)
	)

	const refetchOffer = offerQuery.refetch
	const refetchActive = activeTripQuery.refetch

	useFocusEffect(
		useCallback(() => {
			void refetchOffer()
			void refetchActive()
		}, [refetchOffer, refetchActive])
	)

	if (!driverProfile) {
		return null
	}

	const offer = liveOffer ?? offerQuery.data ?? null

	async function goOnline() {
		if (!driverProfile) {
			return
		}

		if (!driverProfile.isVerified) {
			setError("Your driver account is still pending verification.")
			return
		}

		setBusy(true)
		setError(null)

		try {
			const permission = await Location.requestForegroundPermissionsAsync()

			if (permission.status !== Location.PermissionStatus.GRANTED) {
				setError("Location permission is required to go online.")
				return
			}

			await setDriverStatus("AVAILABLE")
			await refreshProfile()
		} catch (requestError) {
			setError(errorMessage(requestError))
		} finally {
			setBusy(false)
		}
	}

	async function goOffline() {
		if (!driverProfile) {
			return
		}

		setBusy(true)
		setError(null)

		try {
			await setDriverStatus("OFFLINE")
			await setDriverOffline(driverProfile.userId)
			await refreshProfile()
			setLiveOffer(null)
		} catch (requestError) {
			setError(errorMessage(requestError))
		} finally {
			setBusy(false)
		}
	}

	async function handleAccept() {
		if (!offer) {
			return
		}

		setBusy(true)
		setError(null)

		try {
			const trip = await acceptOffer(offer.offerId)
			setLiveOffer(null)
			await queryClient.invalidateQueries({ queryKey: ["trips"] })
			await refreshProfile()
			router.push({
				pathname: "/trip/[id]",
				params: { id: trip.id }
			})
		} catch (requestError) {
			setLiveOffer(null)
			setError(errorMessage(requestError))
			void offerQuery.refetch()
		} finally {
			setBusy(false)
		}
	}

	async function handleReject() {
		if (!offer) {
			return
		}

		setBusy(true)
		setError(null)

		try {
			await rejectOffer(offer.offerId)
			setLiveOffer(null)
			void offerQuery.refetch()
		} catch (requestError) {
			setError(errorMessage(requestError))
			void offerQuery.refetch()
		} finally {
			setBusy(false)
		}
	}

	function handleOfferExpired() {
		setLiveOffer(null)
		void offerQuery.refetch()
	}

	const actionLabel =
		driverProfile.status === "ON_TRIP"
			? "On trip"
			: isOnline
				? "Go offline"
				: "Go online"

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<ScrollView contentContainerStyle={styles.container}>
				<Text style={styles.eyebrow}>DRIVER</Text>
				<Text style={styles.title}>
					{driverProfile.firstName} {driverProfile.lastName}
				</Text>

				{error ? <Text style={styles.error}>{error}</Text> : null}
				{isOnline && pinger.error ? (
					<Text style={styles.error}>{pinger.error}</Text>
				) : null}

				<Card>
					<View style={styles.row}>
						<Text style={styles.label}>Status</Text>
						<StatusPill status={driverProfile.status} />
					</View>
					<View style={styles.row}>
						<Text style={styles.label}>Verification</Text>
						<Text style={styles.value}>
							{driverProfile.isVerified ? "Verified" : "Pending"}
						</Text>
					</View>
					<View style={styles.row}>
						<Text style={styles.label}>Rating</Text>
						<Text style={styles.value}>
							{driverProfile.ratingAverage !== null
								? `${driverProfile.ratingAverage.toFixed(1)} (${driverProfile.ratingCount})`
								: "No ratings yet"}
						</Text>
					</View>
					<View style={styles.row}>
						<Text style={styles.label}>Live updates</Text>
						<Text style={styles.value}>{realtime.status}</Text>
					</View>
				</Card>

				<Button
					title={actionLabel}
					onPress={isOnline ? goOffline : goOnline}
					loading={busy}
					disabled={driverProfile.status === "ON_TRIP" || !driverProfile.isVerified}
				/>

				{!driverProfile.isVerified ? (
					<Card>
						<Text style={styles.cardTitle}>Verification pending</Text>
						<Text style={styles.muted}>
							An admin must verify your driver account before you can go online.
						</Text>
					</Card>
				) : null}

				{offer ? (
					<OfferCard
						offer={offer}
						busy={busy}
						onAccept={handleAccept}
						onReject={handleReject}
						onExpire={handleOfferExpired}
					/>
				) : null}

				{activeTrip ? (
					<Card>
						<View style={styles.row}>
							<Text style={styles.cardTitle}>Active trip</Text>
							<StatusPill status={activeTrip.status} />
						</View>
						<Text style={styles.muted}>
							{Number(activeTrip.fare).toFixed(2)} TRY · {activeTrip.id.slice(0, 8)}
						</Text>
						<Button
							title="Open trip"
							onPress={() =>
								router.push({
									pathname: "/trip/[id]",
									params: { id: activeTrip.id }
								})
							}
						/>
					</Card>
				) : null}

				<View style={styles.linkRow}>
					<Button
						title="Vehicles"
						variant="secondary"
						onPress={() => router.push("/driver/vehicles")}
					/>
					<Button
						title="Driver history"
						variant="secondary"
						onPress={() => router.push("/driver/history")}
					/>
				</View>

				<Card>
					<View style={styles.infoRow}>
						<Ionicons name="car-outline" size={20} color={colors.accent} />
						<Text style={styles.muted}>
							{driverProfile.vehicles.length} vehicle
							{driverProfile.vehicles.length === 1 ? "" : "s"} on file
						</Text>
					</View>
					<Text style={styles.muted}>
						Foreground location is shared while you are online. Background
						location arrives in the final phase.
					</Text>
				</Card>
			</ScrollView>
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: colors.background
	},
	container: {
		padding: spacing.xxl,
		gap: spacing.lg,
		paddingBottom: 40
	},
	eyebrow: {
		fontSize: typography.caption,
		fontWeight: "700",
		letterSpacing: 2,
		color: colors.accent
	},
	title: {
		fontSize: 30,
		fontWeight: "700",
		color: colors.text
	},
	cardTitle: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	row: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: spacing.md
	},
	label: {
		fontSize: typography.label,
		color: colors.subtle
	},
	value: {
		fontSize: typography.body,
		fontWeight: "600",
		color: colors.text
	},
	muted: {
		fontSize: typography.body,
		lineHeight: 21,
		color: colors.muted
	},
	error: {
		color: colors.danger,
		fontSize: typography.body
	},
	linkRow: {
		flexDirection: "row",
		gap: spacing.sm
	},
	infoRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.sm
	}
})

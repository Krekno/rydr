import { DEMO } from "@/lib/demo"
import { UberMapView } from "@/components/map/UberMapView"
import { BottomSheet } from "@/components/ui/BottomSheet"
import { Button } from "@/components/ui/Button"
import { Notice } from "@/components/ui/Notice"
import { StatusPill } from "@/components/ui/StatusPill"
import { useSession } from "@/contexts/SessionContext"
import { setDriverStatus } from "@/features/driver/api"
import { OfferCard } from "@/features/driver/OfferCard"
import { useDriverLocationPinger } from "@/features/driver/useDriverLocationPinger"
import { setDriverOffline } from "@/features/location/api"
import { useCurrentLocation } from "@/features/location/useCurrentLocation"
import { useRealtime } from "@/features/realtime/RealtimeProvider"
import {
	useDriverOffers,
	type DriverOfferEvent
} from "@/features/realtime/hooks"
import { acceptOffer, rejectOffer } from "@/features/trips/api"
import { useActiveTrip, useCurrentOffer } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { colors, radius, shadows, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { useQueryClient } from "@tanstack/react-query"
import * as Location from "expo-location"
import { router, useFocusEffect } from "expo-router"
import { useCallback, useEffect, useRef, useState } from "react"
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	View
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

export default function DriverScreen() {
	const insets = useSafeAreaInsets()
	const { driverProfile, refreshProfile } = useSession()
	const realtime = useRealtime()
	const queryClient = useQueryClient()
	const currentLocation = useCurrentLocation(true)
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
		enabled: !DEMO && isOnline,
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
		return <View style={{ padding: spacing.xl, paddingTop: insets.top + spacing.xl }}><Notice message="Sürücü profili bulunamadı." /><Button title="Yenile" onPress={() => void refreshProfile()} /></View>
	}

	const offer = isOnline && !activeTrip ? liveOffer ?? offerQuery.data ?? null : null

	async function goOnline() {
		if (!driverProfile) {
			return
		}

		if (!driverProfile.vehicles.length) {
			router.push("/driver/vehicles")
			return
		}

		if (!driverProfile.isVerified) {
			setError("Sürücü hesabın henüz onaylanmadı.")
			return
		}

		setBusy(true)
		setError(null)

		try {
			const permission = DEMO ? null : await Location.requestForegroundPermissionsAsync()

			if (permission && permission.status !== Location.PermissionStatus.GRANTED) {
				setError("Çevrimiçi olmak için konum izni gerekiyor.")
				return
			}

			await setDriverStatus("AVAILABLE")
			if (DEMO) await refetchOffer()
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

	async function handleRefresh() {
		await Promise.all([refreshProfile(), refetchOffer(), refetchActive()])
	}

	return (
		<View style={styles.root}>
			<UberMapView
				userLocation={currentLocation.location}
				pickup={
					activeTrip
						? {
								latitude: activeTrip.pickupLatitude,
								longitude: activeTrip.pickupLongitude,
								label: "Alış"
							}
						: null
				}
				destination={
					activeTrip
						? {
								latitude: activeTrip.destinationLatitude,
								longitude: activeTrip.destinationLongitude,
								label: "Varış"
							}
						: null
				}
				showOnlineRadar={isOnline && !activeTrip}
				topInset={insets.top + 68}
				bottomInset={260}
			/>

			{/* Floating Uber Driver Top HUD */}
			<View style={[styles.topHud, { top: insets.top + 12 }]} pointerEvents="box-none">
				<Pressable
					style={({ pressed }) => [styles.hudChip, pressed && styles.pressed]}
					onPress={() => router.push("/driver/vehicles")}
				>
					<Ionicons name="car-sport" size={18} color={colors.text} />
					<Text style={styles.hudChipText}>{driverProfile.vehicles.length}</Text>
				</Pressable>

				<View style={styles.statusPillCenter}>
					<Text style={styles.hudChipText}>Sürücü</Text>
					<StatusPill status={driverProfile.status} />

				</View>

				<Pressable
					accessibilityRole="button"
					accessibilityLabel="Sürücü durumunu yenile"
					style={({ pressed }) => [styles.hudChip, pressed && styles.pressed]}
					onPress={() => {
						void handleRefresh()
					}}
				>
					<Ionicons name="refresh" size={18} color={colors.text} />
				</Pressable>
			</View>

			{/* Floating GO Button when offline & verified */}
			{!isOnline && driverProfile.isVerified && !activeTrip ? (
				<View style={styles.goButtonWrap} pointerEvents="box-none">
					<Pressable
						accessibilityRole="button"
						accessibilityLabel="Çevrimiçi ol"
						disabled={busy}
						onPress={goOnline}
						style={({ pressed }) => [
							styles.goButtonOuter,
							pressed && styles.pressed
						]}
					>
						<View style={styles.goButtonInner}>
							{busy ? (
								<ActivityIndicator color={colors.primaryText} />
							) : (
								<Text style={styles.goText}>BAŞLA</Text>
							)}
						</View>
					</Pressable>
				</View>
			) : null}

			{/* Bottom Sheet / Offer Overlay */}
			<View style={styles.bottomContainer}>
				{offer ? (
					<View style={styles.offerWrap}>
						<OfferCard
							key={offer.expiresAt}
							offer={offer}
							busy={busy}
							onAccept={handleAccept}
							onReject={handleReject}
							onExpire={handleOfferExpired}
						/>
					</View>
				) : null}

				<BottomSheet>
					{error ? <Notice message={error} /> : null}
					{isOnline && pinger.error ? <Notice message={pinger.error} /> : null}

					{!driverProfile.isVerified ? (
						<View style={styles.pendingBanner}>
							<Ionicons name="shield-half" size={22} color={colors.warning} />
							<View style={styles.pendingTextCol}>
								<Text style={styles.sheetTitle}>Onay bekleniyor</Text>
								<Text style={styles.muted}>
									Çevrimiçi olabilmen için hesabının onaylanması gerekiyor.
								</Text>
							</View>
						</View>
					) : activeTrip ? (
						<View style={styles.activeBox}>
							<View style={styles.rowBetween}>
								<View>
									<Text style={styles.eyebrow}>AKTİF YOLCULUK</Text>
									<Text style={styles.sheetTitle}>
										{Number(activeTrip.fare).toFixed(2)} ₺
									</Text>
								</View>
								<StatusPill status={activeTrip.status} />
							</View>
							<Button
								title="Yolculuğu ve rotayı aç"
								icon="navigate"
								variant="blue"
								onPress={() =>
									router.push({
										pathname: "/trip/[id]",
										params: { id: activeTrip.id }
									})
								}
							/>
						</View>
					) : (
						<View style={styles.onlineStateRow}>
							<View style={styles.onlineTitleCol}>
								<Text style={styles.sheetTitle}>
									{isOnline ? "Çevrimiçisin" : "Çevrimdışısın"}
								</Text>
								<Text style={styles.muted}>
									{isOnline
										? DEMO ? currentLocation.location?.address ?? "Konum aranıyor" : `Yakındaki yolcular aranıyor · ${realtime.connected ? "Bağlı" : "Bağlanıyor"}`
										: "İstek almak için BAŞLA’ya dokun."}
								</Text>
							</View>
							{isOnline ? (
								<Pressable
									accessibilityRole="button"
									accessibilityLabel="Çevrimdışı ol"
									disabled={busy}
									onPress={goOffline}
									style={({ pressed }) => [
										styles.offlineBtn,
										pressed && styles.pressed
									]}
								>
									<Ionicons name="power" size={18} color={colors.danger} />
									<Text style={styles.offlineBtnText}>Kapat</Text>
								</Pressable>
							) : null}
						</View>
					)}

					<View style={styles.quickLinks}>
						<Pressable
							style={({ pressed }) => [styles.quickLink, pressed && styles.pressed]}
							onPress={() => router.push("/driver/vehicles")}
						>
							<Ionicons name="car-outline" size={18} color={colors.text} />
							<Text style={styles.quickLinkText}>
								Araçlar ({driverProfile.vehicles.length})
							</Text>
						</Pressable>
						<Pressable
							style={({ pressed }) => [styles.quickLink, pressed && styles.pressed]}
							onPress={() => router.push("/driver/history")}
						>
							<Ionicons name="time-outline" size={18} color={colors.text} />
							<Text style={styles.quickLinkText}>Sürüşlerim</Text>
						</Pressable>
					</View>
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
	topHud: {
		position: "absolute",
		left: spacing.lg,
		right: spacing.lg,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: spacing.sm
	},
	hudChip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		height: 44,
		paddingHorizontal: 14,
		borderRadius: radius.pill,
		backgroundColor: colors.surface,
		borderWidth: 1,
		borderColor: colors.border,
		...shadows.floating
	},
	hudChipText: {
		fontSize: 14,
		fontWeight: "700",
		color: colors.text
	},
	statusPillCenter: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		backgroundColor: colors.surface,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: radius.pill,
		borderWidth: 1,
		borderColor: colors.border,
		...shadows.floating
	},
	goButtonWrap: {
		position: "absolute",
		left: 0,
		right: 0,
		bottom: 200,
		alignItems: "center"
	},
	goButtonOuter: {
		width: 88,
		height: 88,
		borderRadius: 44,
		backgroundColor: colors.surface,
		alignItems: "center",
		justifyContent: "center",
		...shadows.floating
	},
	goButtonInner: {
		width: 76,
		height: 76,
		borderRadius: 38,
		backgroundColor: colors.accentBlue,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 2,
		borderColor: colors.surface
	},
	goText: {
		fontSize: 18,
		fontWeight: "800",
		color: colors.primaryText,
		letterSpacing: 0.5
	},
	bottomContainer: {
		position: "absolute",
		left: 0,
		right: 0,
		bottom: 0
	},
	offerWrap: {
		paddingHorizontal: spacing.md,
		paddingBottom: spacing.md
	},
	pendingBanner: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md,
		backgroundColor: colors.warningSoft,
		padding: spacing.md,
		borderRadius: radius.md
	},
	pendingTextCol: {
		flex: 1,
		gap: 2
	},
	activeBox: {
		gap: spacing.md
	},
	rowBetween: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
	},
	eyebrow: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.2,
		color: colors.accentBlue
	},
	onlineStateRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: spacing.md
	},
	onlineTitleCol: {
		flex: 1,
		gap: 2
	},
	sheetTitle: {
		fontSize: 20,
		fontWeight: "800",
		color: colors.text,
		letterSpacing: -0.4
	},
	muted: {
		fontSize: typography.label,
		lineHeight: 19,
		color: colors.muted
	},
	offlineBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		backgroundColor: colors.dangerSoft,
		paddingHorizontal: 14,
		paddingVertical: 10,
		borderRadius: radius.pill
	},
	offlineBtnText: {
		fontSize: 13,
		fontWeight: "700",
		color: colors.danger
	},
	quickLinks: {
		flexDirection: "row",
		gap: spacing.sm,
		paddingTop: spacing.xs,
		borderTopWidth: 1,
		borderTopColor: colors.border
	},
	quickLink: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		backgroundColor: colors.surfaceSubtle,
		paddingVertical: 11,
		borderRadius: radius.md
	},
	quickLinkText: {
		fontSize: 13,
		fontWeight: "700",
		color: colors.text
	},
	pressed: {
		opacity: 0.72
	}
})

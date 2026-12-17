import { useSession } from "@/contexts/SessionContext"
import { Earnings } from "@/features/driver/Earnings"
import { DEMO, placeName } from "@/lib/demo"
import { Card } from "@/components/ui/Card"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useActiveTrip, useTripHistory } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { colors, radius, spacing, typography } from "@/theme/tokens"
import type { Trip } from "@/types/trip"
import { Ionicons } from "@expo/vector-icons"
import { router, useFocusEffect } from "expo-router"
import { useCallback } from "react"
import {
	FlatList,
	Pressable,
	RefreshControl,
	StyleSheet,
	Text,
	View
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

function formatDate(value: string): string {
	return new Date(value).toLocaleString("tr-TR", {
		day: "2-digit",
		month: "short",
		hour: "2-digit",
		minute: "2-digit"
	})
}

export default function ActivityScreen() {
	const { isDriver } = useSession()
	return isDriver ? <Earnings /> : <PassengerTrips />
}

function PassengerTrips() {
	const activeTripQuery = useActiveTrip()
	const history = useTripHistory()
	const trips: Trip[] = history.data?.content ?? []
	const activeTrip = activeTripQuery.data ?? null
	const refetchHistory = history.refetch
	const refetchActive = activeTripQuery.refetch

	useFocusEffect(
		useCallback(() => {
			void refetchHistory()
			void refetchActive()
		}, [refetchHistory, refetchActive])
	)

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<Text style={styles.title}>Yolculuklar</Text>
			</View>

			{history.isLoading ? (
				<LoadingState message="Yolculukların yükleniyor…" />
			) : history.isError ? (
				<ErrorState
					message={errorMessage(history.error)}
					onRetry={() => history.refetch()}
				/>
			) : (
				<FlatList
					data={trips}
					keyExtractor={(trip) => trip.id}
					contentContainerStyle={styles.list}
					showsVerticalScrollIndicator={false}
					refreshControl={
						<RefreshControl
							refreshing={history.isRefetching}
							onRefresh={() => {
								void refetchHistory()
								void refetchActive()
							}}
							tintColor={colors.text}
						/>
					}
					ListHeaderComponent={
						<>
							{activeTrip ? (
								<View style={styles.sectionBlock}>
									<Text style={styles.sectionTitle}>Devam eden</Text>
									<Pressable
										style={({ pressed }) => pressed && styles.pressed}
										onPress={() =>
											router.push({
												pathname: "/trip/[id]",
												params: { id: activeTrip.id }
											})
										}
									>
										<Card style={styles.activeCard} elevated>
											<View style={styles.cardHeader}>
												<StatusPill status={activeTrip.status} />
												<Text style={styles.fare}>
													{Number(activeTrip.fare).toFixed(2)} ₺
												</Text>
											</View>
											<View style={styles.routeBlock}>
												<View style={styles.carThumb}>
													<Ionicons name="car-sport" size={24} color={colors.text} />
												</View>
												<View style={styles.routeTextCol}>
													<Text style={styles.routePrimary}>
														Araç çağır {activeTrip.id.slice(0, 8)}
													</Text>
													<Text style={styles.routeCoords}>
														{placeName(activeTrip.pickupLatitude, activeTrip.pickupLongitude).split(",")[0]} → {" "}
											{placeName(activeTrip.destinationLatitude, activeTrip.destinationLongitude).split(",")[0]}
													</Text>
												</View>
												<Ionicons
													name="chevron-forward"
													size={18}
													color={colors.subtle}
												/>
											</View>
										</Card>
									</Pressable>
								</View>
							) : null}

							{trips.length > 0 ? (
								<Text style={styles.sectionTitle}>Geçmiş</Text>
							) : null}
						</>
					}
					ListEmptyComponent={
						<EmptyState
							icon="receipt-outline"
							title="Henüz yolculuğun yok"
							message="Tamamlanan ve iptal edilen yolculukların burada görünecek."
						/>
					}
					renderItem={({ item }) => (
						<Pressable
							accessibilityRole="button"
							accessibilityLabel={`Yolculuk ${item.id.slice(0, 8)} ${item.status}`}
							style={({ pressed }) => pressed && styles.pressed}
							onPress={() =>
								router.push({
									pathname: "/trip/[id]",
									params: { id: item.id }
								})
							}
						>
							<Card>
								<View style={styles.tripRow}>
									<View style={styles.carThumb}>
										<Ionicons name="car" size={22} color={colors.text} />
									</View>
									<View style={styles.tripMeta}>
										<Text style={styles.routePrimary}>
											Yolculuk · {item.id.slice(0, 8)}
										</Text>
										<Text style={styles.date}>{formatDate(item.createdAt)}</Text>
										<Text style={styles.routeCoords} numberOfLines={1}>
											{placeName(item.pickupLatitude, item.pickupLongitude).split(",")[0]} → {" "}
											{placeName(item.destinationLatitude, item.destinationLongitude).split(",")[0]}
										</Text>
									</View>
									<View style={styles.tripRight}>
										<Text style={styles.fare}>
											{Number(item.fare).toFixed(2)} ₺
										</Text>
										<StatusPill status={item.status} />
									</View>
								</View>

								{item.status === "COMPLETED" ? (
									<View style={styles.actionFooter}>
										{DEMO && (
											<Pressable
												style={({ pressed }) => [
													styles.actionPill,
													pressed && styles.pressed
												]}
												onPress={() =>
													router.push({
														pathname: "/rating/[tripId]",
														params: { tripId: item.id }
													})
												}
											>
												<Ionicons name="chatbubble-outline" size={14} color={colors.text} />
												<Text style={styles.actionPillText}>Yorum yaz</Text>
											</Pressable>
										)}
										<Pressable
											style={({ pressed }) => [
												styles.actionPill,
												pressed && styles.pressed
											]}
											onPress={() => router.push("/booking")}
										>
											<Ionicons name="refresh" size={14} color={colors.text} />
											<Text style={styles.actionPillText}>Tekrar çağır</Text>
										</Pressable>
									</View>
								) : null}
							</Card>
						</Pressable>
					)}
				/>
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
		paddingHorizontal: spacing.xl,
		paddingTop: spacing.lg,
		paddingBottom: spacing.md
	},
	title: {
		fontSize: typography.hero,
		fontWeight: "800",
		letterSpacing: -0.8,
		color: colors.text
	},
	list: {
		paddingHorizontal: spacing.xl,
		gap: spacing.md,
		paddingBottom: 40
	},
	sectionBlock: {
		gap: spacing.sm,
		marginBottom: spacing.md
	},
	sectionTitle: {
		fontSize: 18,
		fontWeight: "700",
		color: colors.text
	},
	activeCard: {
		borderColor: colors.primary,
		borderWidth: 1.5
	},
	pressed: {
		opacity: 0.72
	},
	cardHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
	},
	routeBlock: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md
	},
	tripRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md
	},
	carThumb: {
		width: 48,
		height: 48,
		borderRadius: radius.md,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
	},
	routeTextCol: {
		flex: 1,
		gap: 2
	},
	tripMeta: {
		flex: 1,
		gap: 2
	},
	tripRight: {
		alignItems: "flex-end",
		gap: 6
	},
	routePrimary: {
		fontSize: 15,
		fontWeight: "700",
		color: colors.text
	},
	fare: {
		fontSize: 15,
		fontWeight: "800",
		color: colors.text
	},
	date: {
		fontSize: typography.caption,
		color: colors.subtle
	},
	routeCoords: {
		fontSize: typography.caption,
		color: colors.muted
	},
	actionFooter: {
		flexDirection: "row",
		gap: spacing.sm,
		paddingTop: spacing.xs,
		borderTopWidth: 1,
		borderTopColor: colors.border
	},
	actionPill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		backgroundColor: colors.surfaceSubtle,
		paddingHorizontal: 12,
		paddingVertical: 7,
		borderRadius: radius.pill
	},
	actionPillText: {
		fontSize: 12,
		fontWeight: "700",
		color: colors.text
	}
})

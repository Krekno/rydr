import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useSession } from "@/contexts/SessionContext"
import { useActiveTrip } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { colors, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { router, useFocusEffect } from "expo-router"
import { useCallback } from "react"
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

export default function RideScreen() {
	const { user } = useSession()
	const activeTripQuery = useActiveTrip()
	const refetchActiveTrip = activeTripQuery.refetch

	useFocusEffect(
		useCallback(() => {
			void refetchActiveTrip()
		}, [refetchActiveTrip])
	)

	const trip = activeTripQuery.data ?? null

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<ScrollView
				contentContainerStyle={styles.container}
				showsVerticalScrollIndicator={false}
				refreshControl={
					<RefreshControl
						refreshing={activeTripQuery.isRefetching}
						onRefresh={() => {
							void refetchActiveTrip()
						}}
						tintColor={colors.text}
					/>
				}
			>
				<View style={styles.header}>
					<View style={styles.headerText}>
						<Text style={styles.brand}>rydr</Text>
						<Text style={styles.title}>
							{user ? `Hi, ${user.firstName}` : "Welcome"}
						</Text>
					</View>
					<View style={styles.avatar}>
						<Ionicons name="person" size={20} color={colors.primaryText} />
					</View>
				</View>

				{activeTripQuery.isLoading ? (
					<LoadingState message="Checking for an active trip…" />
				) : activeTripQuery.isError && !trip ? (
					<ErrorState
						message={errorMessage(activeTripQuery.error)}
						onRetry={() => activeTripQuery.refetch()}
					/>
				) : trip ? (
					<Card style={styles.activeCard}>
						<View style={styles.cardHeader}>
							<Text style={styles.cardLabel}>ACTIVE TRIP</Text>
							<StatusPill status={trip.status} />
						</View>
						<Text style={styles.cardTitle}>
							{Number(trip.fare).toFixed(2)}{" "}
							{trip.status === "REQUESTED" ? "TRY estimate" : "TRY"}
						</Text>
						<Text style={styles.cardBody}>
							Trip {trip.id.slice(0, 8)}
						</Text>
						<Text style={styles.coordinates}>
							{trip.pickupLatitude.toFixed(4)}, {trip.pickupLongitude.toFixed(4)}
						</Text>
						<Button
							title="View trip"
							icon="arrow-forward"
							onPress={() =>
								router.push({
									pathname: "/trip/[id]",
									params: { id: trip.id }
								})
							}
						/>
					</Card>
				) : (
					<Card style={styles.emptyCard}>
						<View style={styles.iconCircle}>
							<Ionicons name="car-outline" size={26} color={colors.text} />
						</View>
						<Text style={styles.cardTitle}>Ready to ride?</Text>
						<Text style={styles.cardBody}>
							Use your location and search a destination to get a fare estimate.
						</Text>
						<Button
							title="Request a ride"
							icon="arrow-forward"
							onPress={() => router.push("/booking")}
						/>
					</Card>
				)}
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
		gap: spacing.xl,
		paddingBottom: 40
	},
	header: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
	},
	headerText: {
		gap: spacing.xs
	},
	brand: {
		fontSize: 16,
		fontWeight: "800",
		letterSpacing: -0.4,
		color: colors.text
	},
	title: {
		fontSize: typography.title,
		fontWeight: "700",
		letterSpacing: -0.5,
		color: colors.text
	},
	avatar: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: colors.primary,
		alignItems: "center",
		justifyContent: "center"
	},
	activeCard: {
		gap: spacing.md
	},
	emptyCard: {
		paddingVertical: spacing.xxl,
		gap: spacing.md
	},
	cardHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
	},
	cardLabel: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.4,
		color: colors.subtle
	},
	cardTitle: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	cardBody: {
		fontSize: typography.body,
		lineHeight: 22,
		color: colors.muted
	},
	coordinates: {
		fontSize: typography.label,
		color: colors.subtle
	},
	iconCircle: {
		width: 52,
		height: 52,
		borderRadius: 26,
		backgroundColor: colors.surfaceMuted,
		alignItems: "center",
		justifyContent: "center"
	}
})

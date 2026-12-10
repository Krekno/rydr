import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useSession } from "@/contexts/SessionContext"
import { useActiveTrip } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { Ionicons } from "@expo/vector-icons"
import { router, useFocusEffect } from "expo-router"
import { useCallback } from "react"
import { ScrollView, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { colors, spacing, typography } from "@/theme/tokens"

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
			<ScrollView contentContainerStyle={styles.container}>
				<View style={styles.header}>
					<View>
						<Text style={styles.eyebrow}>RYDR</Text>
						<Text style={styles.title}>
							{user ? `Hi, ${user.firstName}` : "Welcome"}
						</Text>
					</View>
					<View style={styles.avatar}>
						<Ionicons name="person" size={20} color="#fff" />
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
					<Card>
						<View style={styles.cardHeader}>
							<Text style={styles.cardLabel}>ACTIVE TRIP</Text>
							<StatusPill status={trip.status} />
						</View>
						<Text style={styles.cardTitle}>
							{Number(trip.fare).toFixed(2)} {trip.status === "REQUESTED" ? "TRY estimate" : "TRY"}
						</Text>
						<Text style={styles.cardBody}>
							Trip {trip.id.slice(0, 8)} · {trip.pickupLatitude.toFixed(4)},{" "}
							{trip.pickupLongitude.toFixed(4)}
						</Text>
						<Button
							title="View trip"
							onPress={() =>
								router.push({
									pathname: "/trip/[id]",
									params: { id: trip.id }
								})
							}
						/>
					</Card>
				) : (
					<Card>
						<Ionicons name="map-outline" size={28} color={colors.accent} />
						<Text style={styles.cardTitle}>Ready to ride?</Text>
						<Text style={styles.cardBody}>
							Use your location and search a destination to get a fare estimate.
						</Text>
						<Button
							title="Request a ride"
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
		gap: spacing.lg
	},
	header: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		marginBottom: spacing.sm
	},
	eyebrow: {
		fontSize: typography.caption,
		fontWeight: "700",
		letterSpacing: 2,
		color: colors.accent,
		marginBottom: spacing.xs
	},
	title: {
		fontSize: 28,
		fontWeight: "700",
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
	cardHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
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
	cardBody: {
		fontSize: typography.body,
		lineHeight: 22,
		color: colors.muted
	}
})

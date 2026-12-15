import { Card } from "@/components/ui/Card"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useTripHistory } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { colors, spacing, typography } from "@/theme/tokens"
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
import type { Trip } from "@/types/trip"

function formatDate(value: string): string {
	return new Date(value).toLocaleString(undefined, {
		day: "2-digit",
		month: "short",
		hour: "2-digit",
		minute: "2-digit"
	})
}

export default function TripsScreen() {
	const history = useTripHistory()
	const trips: Trip[] = history.data?.content ?? []
	const refetchHistory = history.refetch

	useFocusEffect(
		useCallback(() => {
			void refetchHistory()
		}, [refetchHistory])
	)

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<Text style={styles.brand}>rydr</Text>
				<Text style={styles.title}>Trips</Text>
				<Text style={styles.subtitle}>Your ride history</Text>
			</View>

			{history.isLoading ? (
				<LoadingState message="Loading your trips…" />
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
							}}
							tintColor={colors.text}
						/>
					}
					ListEmptyComponent={
						<EmptyState
							icon="time-outline"
							title="No trips yet"
							message="Your completed and cancelled rides will appear here."
						/>
					}
					renderItem={({ item }) => (
						<Pressable
							accessibilityRole="button"
							accessibilityLabel={`Trip ${item.id.slice(0, 8)} ${item.status}`}
							style={({ pressed }) => pressed && styles.pressed}
							onPress={() =>
								router.push({
									pathname: "/trip/[id]",
									params: { id: item.id }
								})
							}
						>
							<Card>
								<View style={styles.cardHeader}>
									<StatusPill status={item.status} />
									<Text style={styles.fare}>
										{Number(item.fare).toFixed(2)} TRY
									</Text>
								</View>
								<Text style={styles.date}>{formatDate(item.createdAt)}</Text>
								<View style={styles.routeRow}>
									<Ionicons
										name="location-outline"
										size={15}
										color={colors.subtle}
									/>
									<Text style={styles.route}>
										{item.pickupLatitude.toFixed(4)},{" "}
										{item.pickupLongitude.toFixed(4)} →{" "}
										{item.destinationLatitude.toFixed(4)},{" "}
										{item.destinationLongitude.toFixed(4)}
									</Text>
									<Ionicons
										name="chevron-forward"
										size={16}
										color={colors.subtle}
									/>
								</View>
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
		paddingHorizontal: spacing.xxl,
		paddingTop: spacing.xl,
		paddingBottom: spacing.sm,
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
	subtitle: {
		fontSize: typography.body,
		color: colors.muted
	},
	list: {
		padding: spacing.xxl,
		gap: spacing.md,
		paddingBottom: 40
	},
	pressed: {
		opacity: 0.6
	},
	cardHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
	},
	fare: {
		fontSize: typography.body,
		fontWeight: "700",
		color: colors.text
	},
	date: {
		fontSize: typography.label,
		color: colors.subtle
	},
	routeRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.xs
	},
	route: {
		flex: 1,
		fontSize: typography.label,
		lineHeight: 19,
		color: colors.muted
	}
})

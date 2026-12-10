import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useDriverTripHistory } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { router, useFocusEffect } from "expo-router"
import { useCallback } from "react"
import {
	FlatList,
	RefreshControl,
	StyleSheet,
	Text,
	View
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { colors, spacing, typography } from "@/theme/tokens"

function formatDate(value: string): string {
	return new Date(value).toLocaleString(undefined, {
		day: "2-digit",
		month: "short",
		hour: "2-digit",
		minute: "2-digit"
	})
}

export default function DriverHistoryScreen() {
	const history = useDriverTripHistory()
	const trips = history.data?.content ?? []
	const refetchHistory = history.refetch

	useFocusEffect(
		useCallback(() => {
			void refetchHistory()
		}, [refetchHistory])
	)

	function goBack() {
		if (router.canGoBack()) {
			router.back()
		} else {
			router.replace("/driver")
		}
	}

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<Button title="Back" variant="ghost" onPress={goBack} />
			</View>

			<View style={styles.titleBlock}>
				<Text style={styles.title}>Driver history</Text>
				<Text style={styles.subtitle}>Trips you have driven</Text>
			</View>

			{history.isLoading ? (
				<LoadingState message="Loading driver trips…" />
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
					refreshControl={
						<RefreshControl
							refreshing={history.isRefetching}
							onRefresh={() => {
								void refetchHistory()
							}}
						/>
					}
					ListEmptyComponent={
						<EmptyState
							icon="car-outline"
							title="No driver trips yet"
							message="Completed and cancelled driver trips will appear here."
						/>
					}
					renderItem={({ item }) => (
						<Card>
							<View style={styles.row}>
								<StatusPill status={item.status} />
								<Text style={styles.fare}>
									{Number(item.fare).toFixed(2)} TRY
								</Text>
							</View>
							<Text style={styles.date}>{formatDate(item.createdAt)}</Text>
							<Button
								title="Open trip"
								variant="ghost"
								onPress={() =>
									router.push({
										pathname: "/trip/[id]",
										params: { id: item.id }
									})
								}
							/>
						</Card>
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
		paddingHorizontal: spacing.md,
		paddingTop: spacing.xs
	},
	titleBlock: {
		paddingHorizontal: spacing.xxl,
		paddingBottom: spacing.sm
	},
	title: {
		fontSize: typography.title,
		fontWeight: "700",
		color: colors.text
	},
	subtitle: {
		fontSize: typography.body,
		color: colors.muted,
		marginTop: spacing.xs
	},
	list: {
		padding: spacing.xxl,
		gap: spacing.md,
		paddingBottom: 40
	},
	row: {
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
	}
})

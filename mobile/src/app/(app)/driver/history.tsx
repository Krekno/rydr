import { BackButton } from "@/components/ui/BackButton"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useDriverTripHistory } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { colors, spacing, typography } from "@/theme/tokens"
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
				<BackButton onPress={goBack} />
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
							<Text style={styles.muted}>Trip {item.id.slice(0, 8)}</Text>
							<Button
								title="Open trip"
								icon="arrow-forward"
								variant="secondary"
								size="sm"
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
		paddingHorizontal: spacing.xxl,
		paddingTop: spacing.xs
	},
	titleBlock: {
		paddingHorizontal: spacing.xxl,
		paddingTop: spacing.sm,
		paddingBottom: spacing.sm,
		gap: spacing.xs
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
	},
	muted: {
		fontSize: typography.label,
		color: colors.muted
	}
})

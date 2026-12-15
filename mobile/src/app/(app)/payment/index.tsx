import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { Notice } from "@/components/ui/Notice"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useMyPayments } from "@/features/payment/queries"
import type { Payment } from "@/features/payment/types"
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
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit"
	})
}

function amountLabel(payment: Payment): string {
	if (payment.amount === null) {
		return "—"
	}

	return `${Number(payment.amount).toFixed(2)} ${payment.currency}`
}

export default function PaymentsScreen() {
	const paymentsQuery = useMyPayments()
	const payments = paymentsQuery.data?.content ?? []
	const refetchPayments = paymentsQuery.refetch

	useFocusEffect(
		useCallback(() => {
			void refetchPayments()
		}, [refetchPayments])
	)

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.titleBlock}>
				<Text style={styles.brand}>rydr</Text>
				<Text style={styles.title}>Payments</Text>
				<Text style={styles.subtitle}>Ride receipts and payment status</Text>
			</View>

			<View style={styles.actions}>
				<Button
					title="Cards & buyer"
					icon="card-outline"
					variant="secondary"
					onPress={() => router.push("/payment/cards")}
				/>
			</View>

			{paymentsQuery.isLoading ? (
				<LoadingState message="Loading payments…" />
			) : paymentsQuery.isError ? (
				<ErrorState
					message={errorMessage(paymentsQuery.error)}
					onRetry={() => paymentsQuery.refetch()}
				/>
			) : (
				<FlatList
					data={payments}
					keyExtractor={(payment) => payment.id}
					contentContainerStyle={styles.list}
					showsVerticalScrollIndicator={false}
					refreshControl={
						<RefreshControl
							refreshing={paymentsQuery.isRefetching}
							onRefresh={() => {
								void refetchPayments()
							}}
							tintColor={colors.text}
						/>
					}
					ListEmptyComponent={
						<EmptyState
							icon="card-outline"
							title="No payments yet"
							message="Completed rides will appear here after the card is charged."
						/>
					}
					renderItem={({ item }) => (
						<Card>
							<View style={styles.row}>
								<StatusPill status={item.status} />
								<Text style={styles.amount}>{amountLabel(item)}</Text>
							</View>
							<Text style={styles.date}>{formatDate(item.createdAt)}</Text>
							<Text style={styles.muted}>Trip {item.tripId.slice(0, 8)}</Text>
							{item.status === "PENDING" ? (
								<Text style={styles.muted}>
									Payment is processing. Pull to refresh to check again.
								</Text>
							) : null}
							{item.status === "FAILED" && item.errorMessage ? (
								<Notice message={item.errorMessage} />
							) : null}
							<Button
								title="Open trip"
								icon="arrow-forward"
								variant="secondary"
								size="sm"
								onPress={() =>
									router.push({
										pathname: "/trip/[id]",
										params: { id: item.tripId }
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
	titleBlock: {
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
	actions: {
		paddingHorizontal: spacing.xxl,
		paddingBottom: spacing.md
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
	amount: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	date: {
		fontSize: typography.label,
		color: colors.subtle
	},
	muted: {
		fontSize: typography.body,
		lineHeight: 21,
		color: colors.muted
	}
})

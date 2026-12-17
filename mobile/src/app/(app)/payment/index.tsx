import { BackButton } from "@/components/ui/BackButton"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { Notice } from "@/components/ui/Notice"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useBuyer, useCards, useMyPayments } from "@/features/payment/queries"
import type { Payment } from "@/features/payment/types"
import { errorMessage } from "@/lib/errors"
import { colors, radius, spacing, typography } from "@/theme/tokens"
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
	const buyerQuery = useBuyer()
	const cardsQuery = useCards(Boolean(buyerQuery.data))
	const payments = paymentsQuery.data?.content ?? []
	const refetchPayments = paymentsQuery.refetch
	const defaultCard = cardsQuery.data?.find((c) => c.isDefault) ?? cardsQuery.data?.[0]

	useFocusEffect(
		useCallback(() => {
			void refetchPayments()
		}, [refetchPayments])
	)

	function goBack() {
		if (router.canGoBack()) {
			router.back()
		} else {
			router.replace("/profile")
		}
	}

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<BackButton onPress={goBack} />
				<Text style={styles.headerTitle}>Cüzdan</Text>
				<View style={styles.headerSpacer} />
			</View>

			{paymentsQuery.isLoading ? (
				<LoadingState message="Cüzdan yükleniyor…" />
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
					ListHeaderComponent={
						<View style={styles.heroWrap}>
							{/* Dark Uber Wallet Card */}
							<Pressable
								style={({ pressed }) => [styles.walletCard, pressed && styles.pressed]}
								onPress={() => router.push("/payment/cards")}
							>
								<View style={styles.walletTop}>
									<Text style={styles.walletEyebrow}>RYDR CÜZDAN</Text>
									<Ionicons name="card" size={22} color={colors.primaryText} />
								</View>
								<Text style={styles.walletValue}>
									{defaultCard
										? `${defaultCard.alias} •••• ${defaultCard.lastFour}`
										: buyerQuery.data
											? "Henüz kart eklenmedi"
											: "Ödeme profilini oluştur"}
								</Text>
								<View style={styles.walletFooter}>
									<Text style={styles.walletSub}>
										Kartlarını ve fatura bilgilerini yönet
									</Text>
									<Ionicons
										name="arrow-forward"
										size={16}
										color={colors.primaryText}
									/>
								</View>
							</Pressable>

							<Text style={styles.sectionTitle}>Makbuzlar</Text>
						</View>
					}
					ListEmptyComponent={
						<EmptyState
							icon="card-outline"
							title="Henüz makbuz yok"
							message="Ödemesi alınan yolculukların burada görünecek."
						/>
					}
					renderItem={({ item }) => (
						<Card>
							<View style={styles.row}>
								<StatusPill status={item.status} />
								<Text style={styles.amount}>{amountLabel(item)}</Text>
							</View>
							<Text style={styles.date}>{formatDate(item.createdAt)}</Text>
							<Text style={styles.muted}>Yolculuk #{item.tripId.slice(0, 8)}</Text>
							{item.status === "PENDING" ? (
								<Text style={styles.muted}>
									Ödeme işleniyor. Kontrol etmek için aşağı çek.
								</Text>
							) : null}
							{item.status === "FAILED" && item.errorMessage ? (
								<Notice message={item.errorMessage} />
							) : null}
							<Button
								title="Makbuzu görüntüle"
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
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: spacing.lg,
		paddingVertical: spacing.sm,
		borderBottomWidth: 1,
		borderBottomColor: colors.border
	},
	headerTitle: {
		fontSize: 18,
		fontWeight: "700",
		color: colors.text
	},
	headerSpacer: {
		width: 44
	},
	heroWrap: {
		gap: spacing.lg,
		marginBottom: spacing.xs
	},
	walletCard: {
		backgroundColor: colors.darkCard,
		borderRadius: radius.xl,
		padding: spacing.xl,
		gap: spacing.md
	},
	walletTop: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
	},
	walletEyebrow: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.4,
		color: "#9CA3AF"
	},
	walletValue: {
		fontSize: 22,
		fontWeight: "800",
		color: colors.primaryText
	},
	walletFooter: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		paddingTop: spacing.sm,
		borderTopWidth: 1,
		borderTopColor: colors.darkCardMuted
	},
	walletSub: {
		fontSize: 13,
		fontWeight: "600",
		color: "#D1D5DB"
	},
	sectionTitle: {
		fontSize: 18,
		fontWeight: "700",
		color: colors.text
	},
	pressed: {
		opacity: 0.85
	},
	list: {
		padding: spacing.xl,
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
		fontWeight: "800",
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

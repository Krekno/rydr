import { placeName } from "@/lib/demo"
import { BackButton } from "@/components/ui/BackButton"
import { Card } from "@/components/ui/Card"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { StatusPill } from "@/components/ui/StatusPill"
import { useDriverTripHistory } from "@/features/trips/queries"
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
			router.replace("/")
		}
	}

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<BackButton onPress={goBack} />
				<Text style={styles.headerTitle}>Sürüşlerim</Text>
				<View style={styles.headerSpacer} />
			</View>

			{history.isLoading ? (
				<LoadingState message="Sürüşler yükleniyor…" />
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
							title="Henüz tamamlanan sürüş yok"
							message="Kabul ettiğin sürüşler burada görünecek."
						/>
					}
					renderItem={({ item }) => (
						<Pressable
							style={({ pressed }) => pressed && styles.pressed}
							onPress={() =>
								router.push({
									pathname: "/trip/[id]",
									params: { id: item.id }
								})
							}
						>
							<Card>
								<View style={styles.row}>
									<View style={styles.thumb}>
										<Ionicons name="navigate" size={20} color={colors.text} />
									</View>
									<View style={styles.metaCol}>
										<Text style={styles.tripTitle}>
											{placeName(item.destinationLatitude, item.destinationLongitude).split(",")[0]}
										</Text>
										<Text style={styles.date}>{formatDate(item.createdAt)}</Text>
									</View>
									<View style={styles.rightCol}>
										<Text style={styles.fare}>
											{Number(item.fare).toFixed(2)} ₺
										</Text>
										<StatusPill status={item.status} />
									</View>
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
	list: {
		padding: spacing.xl,
		gap: spacing.md,
		paddingBottom: 40
	},
	pressed: {
		opacity: 0.72
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md
	},
	thumb: {
		width: 44,
		height: 44,
		borderRadius: radius.md,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
	},
	metaCol: {
		flex: 1,
		gap: 2
	},
	tripTitle: {
		fontSize: 15,
		fontWeight: "700",
		color: colors.text
	},
	rightCol: {
		alignItems: "flex-end",
		gap: 6
	},
	fare: {
		fontSize: 15,
		fontWeight: "800",
		color: colors.text
	},
	date: {
		fontSize: typography.caption,
		color: colors.subtle
	}
})

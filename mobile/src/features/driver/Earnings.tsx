import { Button } from "@/components/ui/Button"
import { ErrorState, LoadingState } from "@/components/ui/StateView"
import { useDriverTripHistory } from "@/features/trips/queries"
import { placeName } from "@/lib/demo"
import { errorMessage } from "@/lib/errors"
import { colors, radius, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { router, useFocusEffect } from "expo-router"
import { useCallback } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

function money(value: number) {
	return value.toLocaleString("tr-TR", { style: "currency", currency: "TRY" })
}

export function Earnings() {
	const { data, isLoading, error, refetch } = useDriverTripHistory()
	useFocusEffect(useCallback(() => { void refetch() }, [refetch]))
	const rides = data?.content.filter(t => t.status === "COMPLETED") ?? []
	const total = rides.reduce((sum, t) => sum + Number(t.fare), 0)
	const today = new Date().toDateString()
	const todayRides = rides.filter(t => t.completedAt && new Date(t.completedAt).toDateString() === today)
	const daily = todayRides.reduce((sum, t) => sum + Number(t.fare), 0)

	return (
		<SafeAreaView style={styles.root} edges={["top"]}>
			<ScrollView contentContainerStyle={styles.content}>
				<Text style={styles.heading}>Kazançlar</Text>
				{isLoading ? <LoadingState message="Sürüşler yükleniyor…" /> : error ? (
					<ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
				) : (
					<>
						<View style={styles.summary}>
							<Text style={styles.light}>Bugün · {todayRides.length} sürüş</Text>
							<Text style={styles.amount}>{money(daily)}</Text>
							<Text style={styles.light}>
								{data && data.totalPages > 1 ? "Son 20 kayıtta" : "Toplam"} · {rides.length} sürüş · {money(total)}
							</Text>
						</View>
						<Text style={styles.note}>Tutarlar tamamlanan sürüşlerin brüt ücretidir.</Text>
						<Text style={styles.title}>Son sürüşler</Text>
						{!rides.length && <Text style={styles.note}>İlk sürüşünü bitirdiğinde burada göreceksin.</Text>}
						{rides.slice(0, 5).map(ride => (
							<Pressable key={ride.id} style={styles.row} accessibilityRole="button"
								onPress={() => router.push({ pathname: "/trip/[id]", params: { id: ride.id } })}>
								<Ionicons name="navigate-circle" color={colors.accentBlue} size={32} />
								<View style={styles.info}>
									<Text style={styles.name} numberOfLines={1}>
										{placeName(ride.destinationLatitude, ride.destinationLongitude).split(",")[0]}
									</Text>
									<Text style={styles.note}>{new Date(ride.completedAt ?? ride.createdAt).toLocaleString("tr-TR")}</Text>
								</View>
								<Text style={styles.name}>{money(Number(ride.fare))}</Text>
							</Pressable>
						))}
						<Button title="Tüm sürüşler" variant="secondary" icon="time-outline" onPress={() => router.push("/driver/history")} />
						<Button title="Sürücü paneline dön" icon="navigate" onPress={() => router.navigate("/")} />
					</>
				)}
			</ScrollView>
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({
	root: { flex: 1, backgroundColor: colors.surface },
	content: { padding: spacing.xl, gap: spacing.lg },
	heading: { fontSize: typography.title, fontWeight: "800", color: colors.text },
	summary: { backgroundColor: colors.darkCard, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.sm },
	light: { color: colors.primaryText, fontSize: 15, fontWeight: "600" },
	amount: { color: colors.primaryText, fontSize: 38, fontWeight: "800" },
	title: { fontSize: typography.heading, color: colors.text, fontWeight: "700" },
	row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingBottom: spacing.md,
		borderBottomWidth: 1, borderBottomColor: colors.border },
	info: { flex: 1, gap: 4 },
	name: { fontWeight: "700", color: colors.text, fontSize: 15 },
	note: { color: colors.muted, fontSize: 13 }
})

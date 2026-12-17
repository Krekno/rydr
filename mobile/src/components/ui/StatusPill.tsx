import { colors, radius, spacing, typography } from "@/theme/tokens"
import { StyleSheet, Text, View } from "react-native"
import type { TripStatus } from "@/types/trip"

const statusConfig: Record<TripStatus | string, { color: string; bg: string }> = {
	REQUESTED: { color: colors.accentBlue, bg: colors.accentBlueSoft },
	DRIVER_ASSIGNED: { color: colors.accentBlue, bg: colors.accentBlueSoft },
	DRIVER_ARRIVED: { color: colors.warning, bg: colors.warningSoft },
	IN_PROGRESS: { color: colors.success, bg: colors.successSoft },
	COMPLETED: { color: colors.success, bg: colors.successSoft },
	CANCELLED: { color: colors.danger, bg: colors.dangerSoft },
	NO_DRIVER_AVAILABLE: { color: colors.danger, bg: colors.dangerSoft },
	AVAILABLE: { color: colors.success, bg: colors.successSoft },
	OFFLINE: { color: colors.subtle, bg: colors.surfaceSubtle },
	ON_TRIP: { color: colors.accentBlue, bg: colors.accentBlueSoft },
	PENDING: { color: colors.warning, bg: colors.warningSoft },
	SUCCESS: { color: colors.success, bg: colors.successSoft },
	FAILED: { color: colors.danger, bg: colors.dangerSoft }
}

const labels: Record<string, string> = {
	REQUESTED: "Sürücü aranıyor", DRIVER_ASSIGNED: "Sürücü yolda", DRIVER_ARRIVED: "Sürücü geldi",
	IN_PROGRESS: "Yolda", COMPLETED: "Tamamlandı", CANCELLED: "İptal edildi",
	NO_DRIVER_AVAILABLE: "Sürücü bulunamadı", AVAILABLE: "Çevrimiçi", OFFLINE: "Çevrimdışı",
	ON_TRIP: "Yolculukta", PENDING: "Bekliyor", SUCCESS: "Başarılı", FAILED: "Başarısız"
}

export function StatusPill({ status }: { status: TripStatus | string }) {
	const cfg = statusConfig[status] ?? { color: colors.muted, bg: colors.surfaceSubtle }

	return (
		<View style={[styles.pill, { backgroundColor: cfg.bg }]}>
			<View style={[styles.dot, { backgroundColor: cfg.color }]} />
			<Text style={[styles.text, { color: cfg.color }]}>{labels[status] ?? status.replaceAll("_", " ")}</Text>
		</View>
	)
}

const styles = StyleSheet.create({
	pill: {
		flexDirection: "row",
		alignItems: "center",
		alignSelf: "flex-start",
		borderRadius: radius.pill,
		paddingHorizontal: spacing.md,
		paddingVertical: 5,
		gap: spacing.xs
	},
	dot: {
		width: 6,
		height: 6,
		borderRadius: 3
	},
	text: {
		fontSize: typography.caption,
		fontWeight: "700",
		letterSpacing: 0.3
	}
})

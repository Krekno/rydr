import { colors, radius, spacing, typography } from "@/theme/tokens"
import { StyleSheet, Text, View } from "react-native"
import type { TripStatus } from "@/types/trip"

const statusColors: Record<TripStatus | string, string> = {
	REQUESTED: colors.accent,
	DRIVER_ASSIGNED: colors.accent,
	DRIVER_ARRIVED: colors.warning,
	IN_PROGRESS: colors.warning,
	COMPLETED: colors.success,
	CANCELLED: colors.danger,
	NO_DRIVER_AVAILABLE: colors.danger,
	AVAILABLE: colors.success,
	OFFLINE: colors.subtle,
	ON_TRIP: colors.warning,
	PENDING: colors.warning,
	SUCCESS: colors.success,
	FAILED: colors.danger
}

export function StatusPill({ status }: { status: TripStatus | string }) {
	const color = statusColors[status] ?? colors.muted

	return (
		<View style={[styles.pill, { backgroundColor: `${color}18` }]}>
			<View style={[styles.dot, { backgroundColor: color }]} />
			<Text style={[styles.text, { color }]}>{status.replaceAll("_", " ")}</Text>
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
		paddingVertical: spacing.xs,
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
		letterSpacing: 0.4
	}
})

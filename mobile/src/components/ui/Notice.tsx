import { colors, radius, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { StyleSheet, Text, View } from "react-native"

type Tone = "error" | "success" | "info"

const toneConfig: Record<
	Tone,
	{ icon: keyof typeof Ionicons.glyphMap; color: string; background: string }
> = {
	error: {
		icon: "alert-circle-outline",
		color: colors.danger,
		background: "#FBEFEE"
	},
	success: {
		icon: "checkmark-circle-outline",
		color: colors.success,
		background: "#ECF5EF"
	},
	info: {
		icon: "information-circle-outline",
		color: colors.muted,
		background: colors.surfaceMuted
	}
}

export function Notice({
	message,
	tone = "error"
}: {
	message: string
	tone?: Tone
}) {
	const config = toneConfig[tone]

	return (
		<View style={[styles.container, { backgroundColor: config.background }]}>
			<Ionicons name={config.icon} size={18} color={config.color} />
			<Text style={[styles.text, { color: config.color }]}>{message}</Text>
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: spacing.sm,
		paddingHorizontal: spacing.md,
		paddingVertical: spacing.md,
		borderRadius: radius.md
	},
	text: {
		flex: 1,
		fontSize: typography.label,
		lineHeight: 19,
		fontWeight: "500"
	}
})

import { colors, radius, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { StyleSheet, Text, View } from "react-native"

type Tone = "error" | "success" | "info"

const toneConfig: Record<
	Tone,
	{ icon: keyof typeof Ionicons.glyphMap; color: string; background: string }
> = {
	error: {
		icon: "alert-circle",
		color: colors.danger,
		background: colors.dangerSoft
	},
	success: {
		icon: "checkmark-circle",
		color: colors.success,
		background: colors.successSoft
	},
	info: {
		icon: "information-circle",
		color: colors.accentBlue,
		background: colors.accentBlueSoft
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
		fontWeight: "600"
	}
})

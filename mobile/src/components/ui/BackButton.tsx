import { colors, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { Pressable, StyleSheet, Text } from "react-native"

export function BackButton({ onPress }: { onPress: () => void }) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel="Go back"
			hitSlop={8}
			onPress={onPress}
			style={({ pressed }) => [styles.button, pressed && styles.pressed]}
		>
			<Ionicons name="chevron-back" size={20} color={colors.text} />
			<Text style={styles.label}>Back</Text>
		</Pressable>
	)
}

const styles = StyleSheet.create({
	button: {
		flexDirection: "row",
		alignItems: "center",
		alignSelf: "flex-start",
		minHeight: 44,
		gap: 2,
		paddingRight: spacing.sm
	},
	pressed: {
		opacity: 0.55
	},
	label: {
		fontSize: typography.body,
		fontWeight: "500",
		color: colors.text
	}
})

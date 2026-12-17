import { colors, shadows } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { Pressable, StyleSheet } from "react-native"

export function BackButton({
	onPress,
	floating = false
}: {
	onPress: () => void
	floating?: boolean
}) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel="Geri dön"
			hitSlop={8}
			onPress={onPress}
			style={({ pressed }) => [
				styles.button,
				floating && styles.floating,
				pressed && styles.pressed
			]}
		>
			<Ionicons name="arrow-back" size={20} color={colors.text} />
		</Pressable>
	)
}

const styles = StyleSheet.create({
	button: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
	},
	floating: {
		backgroundColor: colors.surface,
		borderWidth: 1,
		borderColor: colors.border,
		...shadows.floating
	},
	pressed: {
		opacity: 0.65
	}
})

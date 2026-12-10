import { colors, radius, spacing } from "@/theme/tokens"
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native"

type Variant = "primary" | "secondary" | "danger" | "ghost"

interface ButtonProps {
	title: string
	onPress: () => void
	variant?: Variant
	loading?: boolean
	disabled?: boolean
}

export function Button({
	title,
	onPress,
	variant = "primary",
	loading = false,
	disabled = false
}: ButtonProps) {
	const isDisabled = disabled || loading

	return (
		<Pressable
			onPress={onPress}
			disabled={isDisabled}
			style={({ pressed }) => [
				styles.base,
				styles[variant],
				isDisabled && styles.disabled,
				pressed && !isDisabled && styles.pressed
			]}
		>
			{loading ? (
				<ActivityIndicator
					color={variant === "primary" || variant === "danger" ? "#fff" : colors.text}
				/>
			) : (
				<Text style={[styles.text, styles[`${variant}Text`]]}>{title}</Text>
			)}
		</Pressable>
	)
}

const styles = StyleSheet.create({
	base: {
		borderRadius: radius.md,
		paddingVertical: 16,
		paddingHorizontal: spacing.lg,
		alignItems: "center",
		justifyContent: "center",
		minHeight: 52
	},
	primary: {
		backgroundColor: colors.primary
	},
	secondary: {
		backgroundColor: colors.surface,
		borderWidth: 1,
		borderColor: colors.primary
	},
	danger: {
		backgroundColor: colors.danger
	},
	ghost: {
		backgroundColor: "transparent"
	},
	disabled: {
		opacity: 0.55
	},
	pressed: {
		opacity: 0.85
	},
	text: {
		fontSize: 16,
		fontWeight: "600"
	},
	primaryText: {
		color: "#fff"
	},
	secondaryText: {
		color: colors.text
	},
	dangerText: {
		color: "#fff"
	},
	ghostText: {
		color: colors.accent
	}
})

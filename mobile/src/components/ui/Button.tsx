import { colors, radius, spacing } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	type StyleProp,
	type ViewStyle
} from "react-native"

type Variant = "primary" | "secondary" | "danger" | "ghost"
type Size = "md" | "sm"

interface ButtonProps {
	title: string
	onPress: () => void
	variant?: Variant
	size?: Size
	loading?: boolean
	disabled?: boolean
	icon?: keyof typeof Ionicons.glyphMap
	style?: StyleProp<ViewStyle>
}

export function Button({
	title,
	onPress,
	variant = "primary",
	size = "md",
	loading = false,
	disabled = false,
	icon,
	style
}: ButtonProps) {
	const isDisabled = disabled || loading
	const foreground =
		variant === "primary" || variant === "danger" ? colors.primaryText : colors.text

	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={title}
			onPress={onPress}
			disabled={isDisabled}
			style={({ pressed }) => [
				styles.base,
				styles[size],
				styles[variant],
				isDisabled && styles.disabled,
				pressed && !isDisabled && styles.pressed,
				style
			]}
		>
			{loading ? (
				<ActivityIndicator color={foreground} />
			) : (
				<>
					{icon ? (
						<Ionicons
							name={icon}
							size={size === "sm" ? 16 : 18}
							color={foreground}
						/>
					) : null}
					<Text
						style={[
							styles.text,
							size === "sm" && styles.smallText,
							styles[`${variant}Text`]
						]}
					>
						{title}
					</Text>
				</>
			)}
		</Pressable>
	)
}

const styles = StyleSheet.create({
	base: {
		borderRadius: radius.md,
		alignItems: "center",
		justifyContent: "center",
		flexDirection: "row",
		gap: spacing.sm
	},
	md: {
		minHeight: 52,
		paddingVertical: 15,
		paddingHorizontal: spacing.lg
	},
	sm: {
		minHeight: 42,
		paddingVertical: 10,
		paddingHorizontal: spacing.md
	},
	primary: {
		backgroundColor: colors.primary
	},
	secondary: {
		backgroundColor: colors.surface,
		borderWidth: 1,
		borderColor: colors.inputBorder
	},
	danger: {
		backgroundColor: colors.danger
	},
	ghost: {
		backgroundColor: "transparent",
		paddingHorizontal: spacing.sm
	},
	disabled: {
		opacity: 0.45
	},
	pressed: {
		opacity: 0.72
	},
	text: {
		fontSize: 16,
		fontWeight: "600"
	},
	smallText: {
		fontSize: 14
	},
	primaryText: {
		color: colors.primaryText
	},
	secondaryText: {
		color: colors.text
	},
	dangerText: {
		color: colors.primaryText
	},
	ghostText: {
		color: colors.text
	}
})

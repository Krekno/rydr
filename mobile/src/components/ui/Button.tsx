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

type Variant = "primary" | "secondary" | "danger" | "ghost" | "blue"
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
		variant === "primary" || variant === "danger" || variant === "blue"
			? colors.primaryText
			: colors.text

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
		minHeight: 54,
		paddingVertical: 15,
		paddingHorizontal: spacing.lg
	},
	sm: {
		minHeight: 40,
		paddingVertical: 9,
		paddingHorizontal: spacing.md
	},
	primary: {
		backgroundColor: colors.primary
	},
	secondary: {
		backgroundColor: colors.surfaceSubtle
	},
	blue: {
		backgroundColor: colors.accentBlue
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
		opacity: 0.78
	},
	text: {
		fontSize: 16,
		fontWeight: "700",
		letterSpacing: -0.2
	},
	smallText: {
		fontSize: 14,
		fontWeight: "600"
	},
	primaryText: {
		color: colors.primaryText
	},
	secondaryText: {
		color: colors.text
	},
	blueText: {
		color: colors.primaryText
	},
	dangerText: {
		color: colors.primaryText
	},
	ghostText: {
		color: colors.text
	}
})

import { colors, radius, spacing, typography } from "@/theme/tokens"
import { useState, type ReactNode } from "react"
import {
	StyleSheet,
	Text,
	TextInput,
	type TextInputProps,
	type StyleProp,
	type ViewStyle,
	View
} from "react-native"

interface TextFieldProps extends TextInputProps {
	label?: string
	error?: string | null
	containerStyle?: StyleProp<ViewStyle>
	trailing?: ReactNode
	leading?: ReactNode
}

export function TextField({
	label,
	error,
	style,
	containerStyle,
	trailing,
	leading,
	onFocus,
	onBlur,
	...props
}: TextFieldProps) {
	const [focused, setFocused] = useState(false)

	function handleFocus(event: Parameters<NonNullable<TextInputProps["onFocus"]>>[0]) {
		setFocused(true)
		onFocus?.(event)
	}

	function handleBlur(event: Parameters<NonNullable<TextInputProps["onBlur"]>>[0]) {
		setFocused(false)
		onBlur?.(event)
	}

	return (
		<View style={[styles.wrapper, containerStyle]}>
			{label ? <Text style={styles.label}>{label}</Text> : null}
			<View
				style={[
					styles.inputRow,
					focused && styles.inputFocused,
					error && styles.inputError
				]}
			>
				{leading ? <View style={styles.leading}>{leading}</View> : null}
				<TextInput
					placeholderTextColor={colors.subtle}
					style={[styles.input, style]}
					onFocus={handleFocus}
					onBlur={handleBlur}
					{...props}
				/>
				{trailing ? <View style={styles.trailing}>{trailing}</View> : null}
			</View>
			{error ? <Text style={styles.error}>{error}</Text> : null}
		</View>
	)
}

const styles = StyleSheet.create({
	wrapper: {
		gap: spacing.xs
	},
	label: {
		fontSize: typography.label,
		fontWeight: "600",
		color: colors.text
	},
	inputRow: {
		flexDirection: "row",
		alignItems: "center",
		borderWidth: 2,
		borderColor: "transparent",
		borderRadius: radius.md,
		backgroundColor: colors.inputBackground
	},
	inputFocused: {
		borderColor: colors.primary,
		backgroundColor: colors.surface
	},
	inputError: {
		borderColor: colors.danger
	},
	leading: {
		paddingLeft: 14
	},
	input: {
		flex: 1,
		paddingHorizontal: 14,
		paddingVertical: 14,
		fontSize: 16,
		color: colors.text
	},
	trailing: {
		paddingRight: spacing.md
	},
	error: {
		fontSize: typography.caption,
		color: colors.danger
	}
})

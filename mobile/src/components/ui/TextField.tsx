import { colors, radius, spacing, typography } from "@/theme/tokens"
import {
	StyleSheet,
	Text,
	TextInput,
	type TextInputProps,
	View
} from "react-native"

interface TextFieldProps extends TextInputProps {
	label?: string
	error?: string | null
}

export function TextField({ label, error, style, ...props }: TextFieldProps) {
	return (
		<View style={styles.wrapper}>
			{label ? <Text style={styles.label}>{label}</Text> : null}
			<TextInput
				placeholderTextColor={colors.subtle}
				style={[styles.input, error && styles.inputError, style]}
				{...props}
			/>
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
		color: colors.muted
	},
	input: {
		borderWidth: 1,
		borderColor: colors.inputBorder,
		borderRadius: radius.md,
		paddingHorizontal: 14,
		paddingVertical: 13,
		fontSize: 16,
		color: colors.text,
		backgroundColor: "#FBFCFD"
	},
	inputError: {
		borderColor: colors.danger
	},
	error: {
		fontSize: typography.caption,
		color: colors.danger
	}
})

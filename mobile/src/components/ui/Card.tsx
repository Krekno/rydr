import { colors, radius, shadows, spacing } from "@/theme/tokens"
import type { PropsWithChildren } from "react"
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"

export function Card({
	children,
	style,
	elevated = false
}: PropsWithChildren<{ style?: StyleProp<ViewStyle>; elevated?: boolean }>) {
	return <View style={[styles.card, elevated && shadows.subtle, style]}>{children}</View>
}

const styles = StyleSheet.create({
	card: {
		backgroundColor: colors.surface,
		borderRadius: radius.lg,
		padding: spacing.lg,
		gap: spacing.sm,
		borderWidth: 1,
		borderColor: colors.border
	}
})

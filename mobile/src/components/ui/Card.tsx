import { colors, radius, spacing } from "@/theme/tokens"
import type { PropsWithChildren } from "react"
import { StyleSheet, View, type ViewStyle } from "react-native"

export function Card({
	children,
	style
}: PropsWithChildren<{ style?: ViewStyle | ViewStyle[] }>) {
	return <View style={[styles.card, style]}>{children}</View>
}

const styles = StyleSheet.create({
	card: {
		backgroundColor: colors.surface,
		borderRadius: radius.xl,
		padding: spacing.xl,
		gap: spacing.sm,
		borderWidth: 1,
		borderColor: colors.border
	}
})

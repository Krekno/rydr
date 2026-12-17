import { colors, radius, shadows, spacing } from "@/theme/tokens"
import type { PropsWithChildren } from "react"
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"

export function BottomSheet({
	children,
	style,
	dark = false
}: PropsWithChildren<{ style?: StyleProp<ViewStyle>; dark?: boolean }>) {
	return (
		<View style={[styles.sheet, dark && styles.sheetDark, style]}>
			<View style={styles.handleRow}>
				<View style={[styles.handle, dark && styles.handleDark]} />
			</View>
			{children}
		</View>
	)
}

const styles = StyleSheet.create({
	sheet: {
		flexShrink: 1,
		backgroundColor: colors.surface,
		borderTopLeftRadius: radius.xl,
		borderTopRightRadius: radius.xl,
		paddingHorizontal: spacing.xl,
		paddingTop: spacing.sm,
		paddingBottom: spacing.xl,
		gap: spacing.md,
		borderTopWidth: 1,
		borderColor: colors.border,
		...shadows.sheet
	},
	sheetDark: {
		backgroundColor: colors.darkCard,
		borderColor: colors.darkCardMuted
	},
	handleRow: {
		alignItems: "center",
		paddingVertical: spacing.xs
	},
	handle: {
		width: 40,
		height: 4,
		borderRadius: 2,
		backgroundColor: "#D6D6D6"
	},
	handleDark: {
		backgroundColor: "#424242"
	}
})


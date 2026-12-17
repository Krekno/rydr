import { colors, radius, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { StyleSheet, Text, View } from "react-native"
import type { RydrMapProps } from "./RydrMap.types"

export function RydrMap({ style }: RydrMapProps) {
	return (
		<View style={[styles.container, style]}>
			<View style={styles.icon}>
				<Ionicons name="map-outline" size={24} color={colors.text} />
			</View>
			<Text style={styles.title}>Map preview</Text>
			<Text style={styles.body}>
				MapLibre is available in the mobile development build. Search and coordinate
				entry still work here.
			</Text>
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		alignItems: "center",
		justifyContent: "center",
		gap: spacing.xs,
		padding: spacing.xl,
		overflow: "hidden",
		borderRadius: radius.xl,
		borderWidth: 1,
		borderColor: colors.border,
		backgroundColor: colors.surfaceMuted
	},
	icon: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: colors.surface,
		marginBottom: spacing.xs
	},
	title: {
		fontSize: typography.body,
		fontWeight: "700",
		color: colors.text
	},
	body: {
		fontSize: typography.label,
		lineHeight: 19,
		color: colors.muted,
		textAlign: "center"
	}
})

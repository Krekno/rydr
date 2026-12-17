import { colors, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { ActivityIndicator, StyleSheet, Text, View } from "react-native"
import { Button } from "./Button"

export function LoadingState({ message = "Yükleniyor…" }: { message?: string }) {
	return (
		<View style={styles.container}>
			<ActivityIndicator color={colors.text} />
			<Text style={styles.body}>{message}</Text>
		</View>
	)
}

export function ErrorState({
	message,
	onRetry
}: {
	message: string
	onRetry?: () => void
}) {
	return (
		<View style={styles.container}>
			<View style={styles.iconCircle}>
				<Ionicons name="alert-circle" size={26} color={colors.danger} />
			</View>
			<Text style={styles.title}>Bir sorun oluştu</Text>
			<Text style={styles.body}>{message}</Text>
			{onRetry ? (
				<Button title="Tekrar dene" onPress={onRetry} variant="secondary" size="sm" />
			) : null}
		</View>
	)
}

export function EmptyState({
	title,
	message,
	icon = "file-tray-outline"
}: {
	title: string
	message: string
	icon?: keyof typeof Ionicons.glyphMap
}) {
	return (
		<View style={styles.container}>
			<View style={styles.iconCircleMuted}>
				<Ionicons name={icon} size={26} color={colors.text} />
			</View>
			<Text style={styles.title}>{title}</Text>
			<Text style={styles.body}>{message}</Text>
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		alignItems: "center",
		justifyContent: "center",
		gap: spacing.sm,
		paddingVertical: spacing.xxxl,
		paddingHorizontal: spacing.xxl
	},
	iconCircle: {
		width: 52,
		height: 52,
		borderRadius: 26,
		backgroundColor: colors.dangerSoft,
		alignItems: "center",
		justifyContent: "center"
	},
	iconCircleMuted: {
		width: 52,
		height: 52,
		borderRadius: 26,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
	},
	title: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text,
		textAlign: "center"
	},
	body: {
		fontSize: typography.body,
		lineHeight: 22,
		color: colors.muted,
		textAlign: "center"
	}
})

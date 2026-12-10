import { colors, radius, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { ActivityIndicator, StyleSheet, Text, View } from "react-native"
import { Button } from "./Button"

export function LoadingState({ message = "Loading…" }: { message?: string }) {
	return (
		<View style={styles.container}>
			<ActivityIndicator />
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
			<Ionicons name="alert-circle-outline" size={30} color={colors.danger} />
			<Text style={styles.title}>Something went wrong</Text>
			<Text style={styles.body}>{message}</Text>
			{onRetry ? <Button title="Try again" onPress={onRetry} variant="secondary" /> : null}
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
			<Ionicons name={icon} size={32} color={colors.subtle} />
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
	},
	pill: {
		borderRadius: radius.pill
	}
})

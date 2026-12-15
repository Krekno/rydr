import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { formatDuration } from "@/lib/geo"
import { Ionicons } from "@expo/vector-icons"
import { useEffect, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { colors, radius, spacing, typography } from "@/theme/tokens"
import type { DriverOfferEvent } from "@/features/realtime/hooks"
import { remainingSeconds } from "./time"

export function OfferCard({
	offer,
	busy,
	onAccept,
	onReject,
	onExpire
}: {
	offer: DriverOfferEvent
	busy: boolean
	onAccept: () => void
	onReject: () => void
	onExpire: () => void
}) {
	const [now, setNow] = useState(() => Date.now())
	const seconds = remainingSeconds(offer.expiresAt, now)

	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 1000)
		return () => clearInterval(timer)
	}, [])

	useEffect(() => {
		if (seconds === 0) {
			onExpire()
		}
	}, [seconds, onExpire])

	if (seconds === 0) {
		return null
	}

	const urgent = seconds <= 5

	return (
		<Card>
			<View style={styles.header}>
				<View style={styles.icon}>
					<Ionicons name="car-outline" size={22} color={colors.text} />
				</View>
				<View style={styles.titleBlock}>
					<Text style={styles.eyebrow}>NEW OFFER</Text>
					<Text style={styles.title}>Trip request</Text>
				</View>
				<View style={[styles.countdown, urgent && styles.countdownUrgent]}>
					<Text style={[styles.countdownText, urgent && styles.countdownTextUrgent]}>
						{seconds}s
					</Text>
				</View>
			</View>

			<View style={styles.row}>
				<Text style={styles.label}>Pickup ETA</Text>
				<Text style={styles.value}>{formatDuration(offer.duration)}</Text>
			</View>
			<Text style={styles.hint}>Accepting reserves this trip for you.</Text>

			<View style={styles.actions}>
				<Button
					title="Reject"
					variant="secondary"
					onPress={onReject}
					disabled={busy}
					style={styles.action}
				/>
				<Button
					title="Accept"
					onPress={onAccept}
					loading={busy}
					disabled={busy}
					style={styles.action}
				/>
			</View>
		</Card>
	)
}

const styles = StyleSheet.create({
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md
	},
	icon: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: colors.surfaceMuted,
		alignItems: "center",
		justifyContent: "center"
	},
	titleBlock: {
		flex: 1,
		gap: spacing.xs
	},
	eyebrow: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.4,
		color: colors.subtle
	},
	title: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	countdown: {
		minWidth: 48,
		alignItems: "center",
		paddingHorizontal: spacing.sm,
		paddingVertical: spacing.xs,
		borderRadius: radius.pill,
		backgroundColor: colors.surfaceMuted
	},
	countdownUrgent: {
		backgroundColor: "#FBEFEE"
	},
	countdownText: {
		fontSize: typography.label,
		fontWeight: "700",
		color: colors.text
	},
	countdownTextUrgent: {
		color: colors.danger
	},
	row: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center"
	},
	label: {
		fontSize: typography.label,
		color: colors.subtle
	},
	value: {
		fontSize: typography.body,
		fontWeight: "600",
		color: colors.text
	},
	hint: {
		fontSize: typography.label,
		lineHeight: 19,
		color: colors.muted
	},
	actions: {
		flexDirection: "row",
		gap: spacing.sm,
		marginTop: spacing.xs
	},
	action: {
		flex: 1
	}
})

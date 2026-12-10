import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { formatDuration } from "@/lib/geo"
import { Ionicons } from "@expo/vector-icons"
import { useEffect, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { colors, spacing, typography } from "@/theme/tokens"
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

	return (
		<Card>
			<View style={styles.header}>
				<View style={styles.icon}>
					<Ionicons name="car-outline" size={22} color={colors.accent} />
				</View>
				<View style={styles.titleBlock}>
					<Text style={styles.eyebrow}>NEW OFFER</Text>
					<Text style={styles.title}>Trip request</Text>
				</View>
				<Text style={styles.countdown}>{seconds}s</Text>
			</View>

			<View style={styles.row}>
				<Text style={styles.label}>Pickup ETA</Text>
				<Text style={styles.value}>{formatDuration(offer.duration)}</Text>
			</View>
			<Text style={styles.hint}>
				Expires in {seconds} seconds. Accepting reserves the trip for you.
			</Text>

			<View style={styles.actions}>
				<Button
					title="Reject"
					variant="secondary"
					onPress={onReject}
					disabled={busy}
				/>
				<Button
					title="Accept"
					onPress={onAccept}
					loading={busy}
					disabled={busy}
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
		backgroundColor: "#E8F2FE",
		alignItems: "center",
		justifyContent: "center"
	},
	titleBlock: {
		flex: 1,
		gap: spacing.xs
	},
	eyebrow: {
		fontSize: typography.caption,
		fontWeight: "700",
		letterSpacing: 1.5,
		color: colors.accent
	},
	title: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	countdown: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.danger
	},
	row: {
		flexDirection: "row",
		justifyContent: "space-between"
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
		marginTop: spacing.sm
	}
})

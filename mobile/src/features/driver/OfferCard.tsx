import { Button } from "@/components/ui/Button"
import type { DriverOfferEvent } from "@/features/realtime/hooks"
import { formatDuration } from "@/lib/geo"
import { colors, radius, shadows, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { useEffect, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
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
	const progressPct = Math.min(100, Math.max(5, Math.round((seconds / 20) * 100)))

	return (
		<View style={styles.sheet}>
			<View style={styles.header}>
				<View style={styles.badge}>
					<Ionicons name="car-sport" size={16} color={colors.primaryText} />
					<Text style={styles.badgeText}>rydrX</Text>
				</View>

				<View style={[styles.countdown, urgent && styles.countdownUrgent]}>
					<Ionicons
						name="time"
						size={13}
						color={urgent ? colors.danger : colors.primaryText}
					/>
					<Text style={[styles.countdownText, urgent && styles.countdownTextUrgent]}>
						{seconds}sn
					</Text>
				</View>

				<Pressable
					accessibilityRole="button"
					accessibilityLabel="Reddet"
					disabled={busy}
					onPress={onReject}
					style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
				>
					<Ionicons name="close" size={20} color={colors.primaryText} />
				</Pressable>
			</View>

			<View style={styles.progressTrack}>
				<View
					style={[
						styles.progressFill,
						{ width: `${progressPct}%` },
						urgent && styles.progressUrgent
					]}
				/>
			</View>

			<View style={styles.body}>
				<Text style={styles.eyebrow}>YOLCULUK İSTEĞİ</Text>
				<Text style={styles.etaTitle}>{offer.fare != null ? "₺" + offer.fare + " · " : ""}{formatDuration(offer.duration)} uzakta</Text>
				<Text style={styles.subtitle}>
					{offer.pickup && offer.destination ? offer.pickup + " → " + offer.destination : "Yolcunun konumuna gitmek için isteği kabul et."}
				</Text>
			</View>

			<View style={styles.actions}>
				<Button
					title="Reddet"
					variant="secondary"
					onPress={onReject}
					disabled={busy}
					style={styles.declineBtn}
				/>
				<Button
					title="Kabul et"
					variant="blue"
					icon="checkmark"
					onPress={onAccept}
					loading={busy}
					disabled={busy}
					style={styles.acceptBtn}
				/>
			</View>
		</View>
	)
}

const styles = StyleSheet.create({
	sheet: {
		backgroundColor: colors.darkCard,
		borderRadius: radius.xl,
		padding: spacing.xl,
		gap: spacing.md,
		borderWidth: 1,
		borderColor: colors.darkCardMuted,
		...shadows.floating
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: spacing.sm
	},
	badge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		backgroundColor: colors.darkCardMuted,
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: radius.pill
	},
	badgeText: {
		fontSize: 13,
		fontWeight: "700",
		color: colors.primaryText
	},
	countdown: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		backgroundColor: colors.accentBlue,
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: radius.pill
	},
	countdownUrgent: {
		backgroundColor: colors.dangerSoft
	},
	countdownText: {
		fontSize: 13,
		fontWeight: "800",
		color: colors.primaryText
	},
	countdownTextUrgent: {
		color: colors.danger
	},
	closeBtn: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: colors.darkCardMuted,
		alignItems: "center",
		justifyContent: "center"
	},
	pressed: {
		opacity: 0.7
	},
	progressTrack: {
		height: 4,
		borderRadius: 2,
		backgroundColor: colors.darkCardMuted,
		overflow: "hidden"
	},
	progressFill: {
		height: "100%",
		backgroundColor: colors.accentBlue
	},
	progressUrgent: {
		backgroundColor: colors.danger
	},
	body: {
		gap: 4
	},
	eyebrow: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.2,
		color: "#9CA3AF"
	},
	etaTitle: {
		fontSize: 28,
		fontWeight: "800",
		color: colors.primaryText,
		letterSpacing: -0.6
	},
	subtitle: {
		fontSize: typography.label,
		lineHeight: 19,
		color: "#D1D5DB"
	},
	actions: {
		flexDirection: "row",
		gap: spacing.sm,
		marginTop: spacing.xs
	},
	declineBtn: {
		flex: 1
	},
	acceptBtn: {
		flex: 2
	}
})

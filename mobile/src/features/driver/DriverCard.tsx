import { driverFor } from "@/lib/fleet"
import { DEMO } from "@/lib/demo"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { colors, radius, spacing, typography } from "@/theme/tokens"
import type { DriverProfile } from "@/types/driver"
import { Ionicons } from "@expo/vector-icons"
import { Linking, StyleSheet, Text, View } from "react-native"


export function DriverCard({ driver }: { driver: DriverProfile }) {
	const vehicle = driver.vehicles[0]
	const phone = `${driver.countryCode ?? ""} ${driver.phoneNumber ?? ""}`.trim()
	const dialNumber = `${driver.countryCode ?? ""}${driver.phoneNumber ?? ""}`.replace(
		/[^\d+]/g,
		""
	)

	function callDriver() {
		if (!dialNumber) {
			return
		}

		void Linking.openURL(`tel:${dialNumber}`).catch(() => {})
	}

	return (
		<Card style={styles.card}>
			<View style={styles.topRow}>
				<View style={styles.identityRow}>
					<View style={styles.avatar}>
						<Ionicons name="person" size={22} color={colors.primaryText} />
					</View>
					<View style={styles.identityText}>
						<Text style={styles.name}>
							{driver.firstName} {driver.lastName}
						</Text>
					</View>
				</View>

				{vehicle ? (
					<View style={styles.platePill}>
						<Text style={styles.plateText}>{vehicle.licensePlate}</Text>
					</View>
				) : null}
			</View>

			{vehicle ? (
				<View style={styles.vehicleRow}>
					<View style={styles.carBadge}>
						<Ionicons name={DEMO && driverFor(driver.id)?.category === 2 ? "bicycle" : "car-sport"} size={20} color={colors.text} />
					</View>
					<View style={styles.vehicleText}>
						<Text style={styles.vehicle}>
							{vehicle.make} {vehicle.model}
						</Text>
						<Text style={styles.meta}>
							{vehicle.color} · {vehicle.licensePlate}
						</Text>
					</View>
				</View>
			) : null}

			{phone ? (
				<View style={styles.phoneSection}>
					<View style={styles.phoneRow}>
						<Ionicons name="call-outline" size={15} color={colors.muted} />
						<Text style={styles.phone}>{phone}</Text>
					</View>
					<Button
						disabled={DEMO}
						title="Sürücüyü ara"
						icon="call"
						variant="secondary"
						size="sm"
						onPress={callDriver}
					/>
				</View>
			) : null}
		</Card>
	)
}

const styles = StyleSheet.create({
	card: {
		gap: spacing.md
	},
	topRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: spacing.sm
	},
	identityRow: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md
	},
	avatar: {
		width: 48,
		height: 48,
		borderRadius: 24,
		backgroundColor: colors.primary,
		alignItems: "center",
		justifyContent: "center"
	},
	identityText: {
		flex: 1,
		gap: 2
	},
	name: {
		fontSize: 18,
		fontWeight: "700",
		color: colors.text
	},
	meta: {
		fontSize: typography.label,
		color: colors.muted,
		fontWeight: "500"
	},
	platePill: {
		backgroundColor: colors.surfaceSubtle,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: radius.sm,
		borderWidth: 1,
		borderColor: colors.inputBorder
	},
	plateText: {
		fontSize: 13,
		fontWeight: "800",
		color: colors.text,
		letterSpacing: 0.6
	},
	vehicleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md,
		paddingTop: spacing.sm,
		borderTopWidth: 1,
		borderTopColor: colors.border
	},
	carBadge: {
		width: 38,
		height: 38,
		borderRadius: radius.sm,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
	},
	vehicleText: {
		flex: 1,
		gap: 2
	},
	vehicle: {
		fontSize: typography.body,
		fontWeight: "700",
		color: colors.text
	},
	phoneSection: {
		gap: spacing.sm,
		paddingTop: spacing.sm,
		borderTopWidth: 1,
		borderTopColor: colors.border
	},
	phoneRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6
	},
	phone: {
		fontSize: typography.body,
		fontWeight: "600",
		color: colors.text
	}
})

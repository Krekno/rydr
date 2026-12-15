import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { colors, spacing, typography } from "@/theme/tokens"
import type { DriverProfile } from "@/types/driver"
import { Ionicons } from "@expo/vector-icons"
import { Linking, StyleSheet, Text, View } from "react-native"

function ratingLabel(driver: DriverProfile): string {
	if (driver.ratingCount > 0 && driver.ratingAverage !== null) {
		const label = driver.ratingCount === 1 ? "rating" : "ratings"
		return `${driver.ratingAverage.toFixed(1)} · ${driver.ratingCount} ${label}`
	}

	return "New driver"
}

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
		<Card>
			<Text style={styles.label}>YOUR DRIVER</Text>

			<View style={styles.identityRow}>
				<View style={styles.avatar}>
					<Ionicons name="person" size={20} color={colors.primaryText} />
				</View>
				<View style={styles.identityText}>
					<Text style={styles.name}>
						{driver.firstName} {driver.lastName}
					</Text>
					<Text style={styles.meta}>{ratingLabel(driver)}</Text>
				</View>
			</View>

			{vehicle ? (
				<View style={styles.vehicleRow}>
					<Ionicons name="car-outline" size={20} color={colors.text} />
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
				<>
					<Text style={styles.phone}>{phone}</Text>
					<Button title="Call driver" variant="secondary" onPress={callDriver} />
				</>
			) : null}
		</Card>
	)
}

const styles = StyleSheet.create({
	label: {
		fontSize: 11,
		fontWeight: "700",
		letterSpacing: 1.5,
		color: colors.subtle
	},
	identityRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md
	},
	avatar: {
		width: 44,
		height: 44,
		borderRadius: 22,
		backgroundColor: colors.primary,
		alignItems: "center",
		justifyContent: "center"
	},
	identityText: {
		flex: 1,
		gap: spacing.xs
	},
	name: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	meta: {
		fontSize: typography.label,
		color: colors.muted
	},
	vehicleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md,
		paddingTop: spacing.sm,
		borderTopWidth: 1,
		borderTopColor: colors.border
	},
	vehicleText: {
		flex: 1,
		gap: spacing.xs
	},
	vehicle: {
		fontSize: typography.body,
		fontWeight: "600",
		color: colors.text
	},
	phone: {
		fontSize: typography.body,
		fontWeight: "600",
		color: colors.text
	}
})

import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { Notice } from "@/components/ui/Notice"
import { StatusPill } from "@/components/ui/StatusPill"
import { TextField } from "@/components/ui/TextField"
import { useSession } from "@/contexts/SessionContext"
import { useRealtime } from "@/features/realtime/RealtimeProvider"
import api from "@/lib/api"
import { confirmAction } from "@/lib/confirm"
import { errorMessage } from "@/lib/errors"
import {
	isValidCountryCode,
	isValidPassword,
	isValidPhoneNumber
} from "@/lib/validation"
import { colors, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { router } from "expo-router"
import { useState } from "react"
import {
	Pressable,
	RefreshControl,
	StyleSheet,
	Text,
	View
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

export default function ProfileScreen() {
	const { user, driverProfile, signOut, refreshProfile } = useSession()
	const realtime = useRealtime()

	const [firstName, setFirstName] = useState(user?.firstName ?? "")
	const [lastName, setLastName] = useState(user?.lastName ?? "")
	const [countryCode, setCountryCode] = useState(user?.countryCode ?? "+90")
	const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? "")

	const [currentPassword, setCurrentPassword] = useState("")
	const [newPassword, setNewPassword] = useState("")

	const [saving, setSaving] = useState(false)
	const [changingPassword, setChangingPassword] = useState(false)
	const [applying, setApplying] = useState(false)
	const [refreshing, setRefreshing] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [refreshError, setRefreshError] = useState<string | null>(null)
	const [success, setSuccess] = useState<string | null>(null)

	function validateProfile(): string | null {
		if (!firstName.trim() || !lastName.trim()) {
			return "First and last name are required."
		}
		if (!isValidCountryCode(countryCode)) {
			return "Country code must look like +90."
		}
		if (!isValidPhoneNumber(phoneNumber)) {
			return "Phone number must contain 7–15 digits."
		}
		return null
	}

	async function saveProfile() {
		const validationError = validateProfile()
		if (validationError) {
			setError(validationError)
			setSuccess(null)
			return
		}

		setSaving(true)
		setError(null)
		setSuccess(null)

		try {
			await api.put("/api/users/me", {
				firstName: firstName.trim(),
				lastName: lastName.trim(),
				countryCode: countryCode.trim(),
				phoneNumber: phoneNumber.trim()
			})
			await refreshProfile()
			setSuccess("Profile updated.")
		} catch (requestError) {
			setError(errorMessage(requestError))
		} finally {
			setSaving(false)
		}
	}

	async function changePassword() {
		if (!currentPassword || !isValidPassword(newPassword)) {
			setError("Enter your current password and a new password of at least 8 characters.")
			setSuccess(null)
			return
		}

		setChangingPassword(true)
		setError(null)
		setSuccess(null)

		try {
			await api.patch("/api/users/me/password", {
				currentPassword,
				newPassword
			})
			setCurrentPassword("")
			setNewPassword("")
			setSuccess("Password changed.")
		} catch (requestError) {
			setError(errorMessage(requestError))
		} finally {
			setChangingPassword(false)
		}
	}

	async function confirmBecomeDriver() {
		const confirmed = await confirmAction(
			"Become a driver",
			"This changes your account role to driver. You can still request rides.",
			"Apply"
		)

		if (!confirmed) {
			return
		}

		setApplying(true)
		setError(null)
		setSuccess(null)

		try {
			await api.post("/api/drivers/apply")
			await refreshProfile()
			setSuccess("Driver application created. Waiting for verification.")
		} catch (requestError) {
			setError(errorMessage(requestError))
		} finally {
			setApplying(false)
		}
	}

	async function confirmSignOut() {
		const confirmed = await confirmAction(
			"Log out",
			"Are you sure you want to log out?",
			"Log out",
			true
		)

		if (confirmed) {
			await signOut()
		}
	}

	async function handleRefresh() {
		setRefreshing(true)
		setRefreshError(null)

		try {
			const refreshed = await refreshProfile()
			setFirstName(refreshed.firstName)
			setLastName(refreshed.lastName)
			setCountryCode(refreshed.countryCode)
			setPhoneNumber(refreshed.phoneNumber)
		} catch (requestError) {
			setRefreshError(errorMessage(requestError))
		} finally {
			setRefreshing(false)
		}
	}

	if (!user) {
		return null
	}

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<KeyboardScreen
				contentContainerStyle={styles.container}
				showsVerticalScrollIndicator={false}
				refreshControl={
					<RefreshControl
						refreshing={refreshing}
						onRefresh={handleRefresh}
						tintColor={colors.text}
					/>
				}
			>
				<View style={styles.header}>
					<Text style={styles.brand}>rydr</Text>
					<Text style={styles.title}>Profile</Text>
					<Text style={styles.subtitle}>{user.email}</Text>
				</View>

				{error ? <Notice message={error} /> : null}
				{refreshError ? <Notice message={refreshError} /> : null}
				{success ? <Notice tone="success" message={success} /> : null}

				<Card>
					<View style={styles.cardHeader}>
						<Text style={styles.cardTitle}>Account</Text>
						<View style={styles.modePill}>
							<Text style={styles.modeText}>
								{driverProfile ? "Rider & driver" : "Rider"}
							</Text>
						</View>
					</View>

					<View style={styles.row}>
						<Text style={styles.label}>Driver status</Text>
						{driverProfile ? (
							<StatusPill status={driverProfile.status} />
						) : (
							<Text style={styles.value}>Not registered</Text>
						)}
					</View>

					{driverProfile ? (
						<View style={styles.row}>
							<Text style={styles.label}>Verification</Text>
							<Text style={styles.value}>
								{driverProfile.isVerified ? "Verified" : "Pending"}
							</Text>
						</View>
					) : null}

					<View style={styles.row}>
						<Text style={styles.label}>Live updates</Text>
						<Text style={styles.value}>{realtime.status}</Text>
					</View>

					{driverProfile ? (
						<Text style={styles.hint}>
							Open the Drive tab for the driver dashboard.
						</Text>
					) : (
						<>
							<Text style={styles.hint}>
								Rider features stay available after you apply to drive.
							</Text>
							<Button
								title="Apply to drive"
								icon="car-outline"
								variant="secondary"
								onPress={confirmBecomeDriver}
								loading={applying}
							/>
						</>
					)}
				</Card>

				<Card>
					<Text style={styles.cardTitle}>Payments</Text>
					<Text style={styles.hint}>
						View ride receipts and manage your buyer profile and cards.
					</Text>
					<Button
						title="Payments & cards"
						icon="card-outline"
						variant="secondary"
						onPress={() => router.push("/payment")}
					/>
				</Card>

				<Card>
					<Text style={styles.cardTitle}>Personal information</Text>

					<View style={styles.rowInputs}>
						<TextField
							containerStyle={styles.flex}
							label="First name"
							placeholder="First name"
							value={firstName}
							onChangeText={setFirstName}
						/>
						<TextField
							containerStyle={styles.flex}
							label="Last name"
							placeholder="Last name"
							value={lastName}
							onChangeText={setLastName}
						/>
					</View>

					<View style={styles.rowInputs}>
						<TextField
							containerStyle={styles.countryCode}
							label="Code"
							placeholder="+90"
							value={countryCode}
							onChangeText={setCountryCode}
							keyboardType="phone-pad"
						/>
						<TextField
							containerStyle={styles.flex}
							label="Phone number"
							placeholder="Phone number"
							value={phoneNumber}
							onChangeText={setPhoneNumber}
							keyboardType="phone-pad"
						/>
					</View>

					<Button title="Save profile" onPress={saveProfile} loading={saving} />
				</Card>

				<Card>
					<Text style={styles.cardTitle}>Password</Text>

					<TextField
						label="Current password"
						placeholder="Current password"
						value={currentPassword}
						onChangeText={setCurrentPassword}
						secureTextEntry
					/>
					<TextField
						label="New password"
						placeholder="At least 8 characters"
						value={newPassword}
						onChangeText={setNewPassword}
						secureTextEntry
					/>

					<Button
						title="Change password"
						variant="secondary"
						onPress={changePassword}
						loading={changingPassword}
					/>
				</Card>

				<Pressable
					accessibilityRole="button"
					style={({ pressed }) => [styles.logout, pressed && styles.logoutPressed]}
					onPress={confirmSignOut}
				>
					<Ionicons name="log-out-outline" size={20} color={colors.danger} />
					<Text style={styles.logoutText}>Log out</Text>
				</Pressable>
			</KeyboardScreen>
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: colors.background
	},
	container: {
		padding: spacing.xxl,
		gap: spacing.lg,
		paddingBottom: 48
	},
	header: {
		gap: spacing.xs
	},
	brand: {
		fontSize: 16,
		fontWeight: "800",
		letterSpacing: -0.4,
		color: colors.text
	},
	title: {
		fontSize: typography.title,
		fontWeight: "700",
		letterSpacing: -0.5,
		color: colors.text
	},
	subtitle: {
		fontSize: typography.body,
		color: colors.muted
	},
	cardHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: spacing.md
	},
	cardTitle: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	modePill: {
		paddingHorizontal: spacing.md,
		paddingVertical: spacing.xs,
		borderRadius: 999,
		backgroundColor: colors.surfaceMuted
	},
	modeText: {
		fontSize: typography.caption,
		fontWeight: "600",
		color: colors.muted
	},
	row: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: spacing.md
	},
	label: {
		fontSize: typography.label,
		color: colors.muted
	},
	value: {
		fontSize: typography.label,
		fontWeight: "600",
		color: colors.text
	},
	hint: {
		fontSize: typography.label,
		lineHeight: 19,
		color: colors.muted
	},
	rowInputs: {
		flexDirection: "row",
		gap: spacing.sm
	},
	flex: {
		flex: 1
	},
	countryCode: {
		width: 88
	},
	logout: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: spacing.sm,
		minHeight: 48,
		paddingVertical: spacing.md,
		borderRadius: 12,
		borderWidth: 1,
		borderColor: colors.border,
		backgroundColor: colors.surface
	},
	logoutPressed: {
		opacity: 0.6
	},
	logoutText: {
		color: colors.danger,
		fontSize: typography.body,
		fontWeight: "600"
	}
})

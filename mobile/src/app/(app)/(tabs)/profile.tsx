import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { StatusPill } from "@/components/ui/StatusPill"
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
import { Ionicons } from "@expo/vector-icons"
import { router } from "expo-router"
import { useState } from "react"
import {
	ActivityIndicator,
	Pressable,
	RefreshControl,
	StyleSheet,
	Text,
	TextInput,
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
				refreshControl={
					<RefreshControl
						refreshing={refreshing}
						onRefresh={handleRefresh}
						tintColor="#208AEF"
					/>
				}
			>
					<Text style={styles.title}>Profile</Text>
					<Text style={styles.subtitle}>{user.email}</Text>

					{error ? <Text style={styles.error}>{error}</Text> : null}
					{refreshError ? <Text style={styles.error}>{refreshError}</Text> : null}
					{success ? <Text style={styles.success}>{success}</Text> : null}

					<View style={styles.card}>
						<Text style={styles.cardTitle}>Account mode</Text>

						<View style={styles.row}>
							<Text style={styles.label}>Mode</Text>
							<Text style={styles.value}>
								{driverProfile ? "Rider and driver" : "Rider"}
							</Text>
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
									Rider features stay available on this account.
								</Text>
								<Pressable
									style={[styles.secondaryButton, applying && styles.buttonDisabled]}
									onPress={confirmBecomeDriver}
									disabled={applying}
								>
									{applying ? (
										<ActivityIndicator color="#111" />
									) : (
										<Text style={styles.secondaryButtonText}>
											Apply to drive
										</Text>
									)}
								</Pressable>
							</>
						)}
					</View>

					<View style={styles.card}>
						<Text style={styles.cardTitle}>Payments</Text>
						<Text style={styles.hint}>
							View ride receipts and manage your buyer profile and cards.
						</Text>
						<Pressable
							style={styles.secondaryButton}
							onPress={() => router.push("/payment")}
						>
							<Text style={styles.secondaryButtonText}>Payments & cards</Text>
						</Pressable>
					</View>

					<View style={styles.card}>
						<Text style={styles.cardTitle}>Personal information</Text>

						<TextInput
							style={styles.input}
							placeholder="First name"
							value={firstName}
							onChangeText={setFirstName}
						/>
						<TextInput
							style={styles.input}
							placeholder="Last name"
							value={lastName}
							onChangeText={setLastName}
						/>

						<View style={styles.phoneRow}>
							<TextInput
								style={[styles.input, styles.countryCode]}
								placeholder="+90"
								value={countryCode}
								onChangeText={setCountryCode}
								keyboardType="phone-pad"
							/>
							<TextInput
								style={[styles.input, styles.phoneNumber]}
								placeholder="Phone number"
								value={phoneNumber}
								onChangeText={setPhoneNumber}
								keyboardType="phone-pad"
							/>
						</View>

						<Pressable
							style={[styles.button, saving && styles.buttonDisabled]}
							onPress={saveProfile}
							disabled={saving}
						>
							{saving ? (
								<ActivityIndicator color="#fff" />
							) : (
								<Text style={styles.buttonText}>Save profile</Text>
							)}
						</Pressable>
					</View>

					<View style={styles.card}>
						<Text style={styles.cardTitle}>Password</Text>

						<TextInput
							style={styles.input}
							placeholder="Current password"
							value={currentPassword}
							onChangeText={setCurrentPassword}
							secureTextEntry
						/>
						<TextInput
							style={styles.input}
							placeholder="New password (minimum 8 characters)"
							value={newPassword}
							onChangeText={setNewPassword}
							secureTextEntry
						/>

						<Pressable
							style={[styles.button, changingPassword && styles.buttonDisabled]}
							onPress={changePassword}
							disabled={changingPassword}
						>
							{changingPassword ? (
								<ActivityIndicator color="#fff" />
							) : (
								<Text style={styles.buttonText}>Change password</Text>
							)}
						</Pressable>
					</View>

					<Pressable style={styles.logout} onPress={confirmSignOut}>
						<Ionicons name="log-out-outline" size={20} color="#C62828" />
						<Text style={styles.logoutText}>Log out</Text>
					</Pressable>
			</KeyboardScreen>
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: "#F7F8FA"
	},
	container: {
		padding: 24,
		gap: 16,
		paddingBottom: 48
	},
	title: {
		fontSize: 32,
		fontWeight: "700",
		color: "#111"
	},
	subtitle: {
		fontSize: 15,
		color: "#5C6270",
		marginTop: -8
	},
	card: {
		backgroundColor: "#fff",
		borderRadius: 18,
		padding: 20,
		gap: 12,
		borderWidth: 1,
		borderColor: "#ECEEF2"
	},
	cardTitle: {
		fontSize: 17,
		fontWeight: "700",
		color: "#111"
	},
	input: {
		borderWidth: 1,
		borderColor: "#DDE1E7",
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingVertical: 13,
		fontSize: 16,
		color: "#111",
		backgroundColor: "#FBFCFD"
	},
	phoneRow: {
		flexDirection: "row",
		gap: 10
	},
	countryCode: {
		width: 88
	},
	phoneNumber: {
		flex: 1
	},
	button: {
		backgroundColor: "#111",
		borderRadius: 12,
		paddingVertical: 15,
		alignItems: "center"
	},
	buttonDisabled: {
		opacity: 0.6
	},
	buttonText: {
		color: "#fff",
		fontSize: 16,
		fontWeight: "600"
	},
	secondaryButton: {
		borderWidth: 1,
		borderColor: "#111",
		borderRadius: 12,
		paddingVertical: 14,
		alignItems: "center"
	},
	secondaryButtonText: {
		color: "#111",
		fontSize: 15,
		fontWeight: "600"
	},
	row: {
		flexDirection: "row",
		justifyContent: "space-between"
	},
	label: {
		fontSize: 14,
		color: "#8A8F98"
	},
	value: {
		fontSize: 14,
		fontWeight: "600",
		color: "#111"
	},
	hint: {
		fontSize: 14,
		lineHeight: 21,
		color: "#5C6270"
	},
	logout: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingVertical: 16
	},
	logoutText: {
		color: "#C62828",
		fontSize: 16,
		fontWeight: "600"
	},
	error: {
		color: "#C62828",
		fontSize: 14,
		lineHeight: 20
	},
	success: {
		color: "#1B7F4C",
		fontSize: 14,
		lineHeight: 20
	}
})

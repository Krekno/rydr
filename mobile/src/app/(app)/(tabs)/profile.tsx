import { DEMO } from "@/lib/demo"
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
import { colors, radius, spacing, typography } from "@/theme/tokens"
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
	const { user, driverProfile, isDriver, signOut, refreshProfile } = useSession()
	const realtime = useRealtime()

	const [firstName, setFirstName] = useState(user?.firstName ?? "")
	const [lastName, setLastName] = useState(user?.lastName ?? "")
	const [countryCode, setCountryCode] = useState(user?.countryCode ?? "+90")
	const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber ?? "")

	const [currentPassword, setCurrentPassword] = useState("")
	const [newPassword, setNewPassword] = useState("")

	const [saving, setSaving] = useState(false)
	const [changingPassword, setChangingPassword] = useState(false)
	const [refreshing, setRefreshing] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [refreshError, setRefreshError] = useState<string | null>(null)
	const [success, setSuccess] = useState<string | null>(null)

	function validateProfile(): string | null {
		if (!firstName.trim() || !lastName.trim()) {
			return "Ad ve soyad gerekli."
		}
		if (!isValidCountryCode(countryCode)) {
			return "Ülke kodunu +90 biçiminde gir."
		}
		if (!isValidPhoneNumber(phoneNumber)) {
			return "Telefon numarası 7–15 rakam olmalı."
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
			setSuccess("Profil güncellendi.")
		} catch (requestError) {
			setError(errorMessage(requestError))
		} finally {
			setSaving(false)
		}
	}

	async function changePassword() {
		if (!currentPassword || !isValidPassword(newPassword)) {
			setError("Mevcut şifreni ve en az 8 karakterlik yeni şifreni gir.")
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
			setSuccess("Şifre değiştirildi.")
		} catch (requestError) {
			setError(errorMessage(requestError))
		} finally {
			setChangingPassword(false)
		}
	}

	async function confirmSignOut() {
		const confirmed = await confirmAction(
			"Çıkış yap",
			"Çıkış yapmak istediğine emin misin?",
			"Çıkış yap",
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
				{/* Uber Account Hero Header */}
				<View style={styles.heroHeader}>
					<View style={styles.heroText}>
						<Text style={styles.title}>
							{user.firstName} {user.lastName}
						</Text>
						<Text style={styles.subtitle}>{user.email}</Text>
						<View style={styles.badgesRow}>
							<View style={styles.modePill}>
								<Text style={styles.modeText}>
									{isDriver ? "Sürücü" : "Yolcu"}
								</Text>
							</View>
						</View>
					</View>

					<View style={styles.avatar}>
						<Ionicons name="person" size={28} color={colors.primaryText} />
					</View>
				</View>

				{/* Uber Quick Action Tiles */}
				<View style={styles.tilesRow}>
					<Pressable
						style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
						onPress={() => router.push(isDriver ? "/driver/vehicles" : "/payment")}
					>
						<Ionicons name={isDriver ? "car-outline" : "wallet-outline"} size={24} color={colors.text} />
						<Text style={styles.tileLabel}>{isDriver ? "Araçlarım" : "Cüzdan"}</Text>
					</Pressable>

					<Pressable
						style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
						onPress={() => router.push("/trips")}
					>
						<Ionicons name="receipt-outline" size={24} color={colors.text} />
						<Text style={styles.tileLabel}>{isDriver ? "Kazançlar" : "Yolculuklar"}</Text>
					</Pressable>

					<Pressable
						style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
						onPress={() => router.push(isDriver ? "/driver/history" : "/")}
					>
						<Ionicons name="car-sport-outline" size={24} color={colors.text} />
						<Text style={styles.tileLabel}>{isDriver ? "Sürüşlerim" : "Ana sayfa"}</Text>
					</Pressable>
				</View>

				{error ? <Notice message={error} /> : null}
				{refreshError ? <Notice message={refreshError} /> : null}
				{success ? <Notice tone="success" message={success} /> : null}

				{/* Driver / Live Status Card */}
				<Card>
					<View style={styles.cardHeader}>
						<Text style={styles.cardTitle}>Hesap durumu</Text>
						{driverProfile ? <StatusPill status={driverProfile.status} /> : null}
					</View>

					<View style={styles.row}>
						<Text style={styles.label}>Canlı bağlantı</Text>
						<Text style={styles.value}>{DEMO ? "Demo" : realtime.connected ? "Bağlı" : "Bağlı değil"}</Text>
					</View>

					{driverProfile ? (
						<>
							<View style={styles.row}>
								<Text style={styles.label}>Sürücü onayı</Text>
								<Text style={styles.value}>
									{driverProfile.isVerified ? "Onaylandı" : "İnceleniyor"}
								</Text>
							</View>
							<Button
								title="Sürücü panelini aç"
								icon="navigate"
								variant="secondary"
								onPress={() => router.push("/")}
							/>
						</>
					) : null}
				</Card>

				{!isDriver && (
					<Pressable
						style={({ pressed }) => pressed && styles.pressed}
						onPress={() => router.push("/payment")}
					>
						<Card>
							<View style={styles.menuRow}>
								<View style={styles.menuIcon}>
									<Ionicons name="card" size={20} color={colors.text} />
								</View>
								<View style={styles.menuTextCol}>
									<Text style={styles.menuTitle}>Ödemeler ve kartlar</Text>
									<Text style={styles.hint}>
										Kartlarını, fatura bilgilerini ve makbuzlarını yönet
									</Text>
								</View>
								<Ionicons name="chevron-forward" size={18} color={colors.subtle} />
							</View>
						</Card>
					</Pressable>
				)}

				{/* Personal Information */}
				<Card>
					<Text style={styles.cardTitle}>Kişisel bilgiler</Text>

					<View style={styles.rowInputs}>
						<TextField
							containerStyle={styles.flex}
							label="Ad"
							placeholder="Ad"
							value={firstName}
							onChangeText={setFirstName}
						/>
						<TextField
							containerStyle={styles.flex}
							label="Soyad"
							placeholder="Soyad"
							value={lastName}
							onChangeText={setLastName}
						/>
					</View>

					<View style={styles.rowInputs}>
						<TextField
							containerStyle={styles.countryCode}
							label="Kod"
							placeholder="+90"
							value={countryCode}
							onChangeText={setCountryCode}
							keyboardType="phone-pad"
						/>
						<TextField
							containerStyle={styles.flex}
							label="Telefon numarası"
							placeholder="Telefon numarası"
							value={phoneNumber}
							onChangeText={setPhoneNumber}
							keyboardType="phone-pad"
						/>
					</View>

					<Button title="Profili kaydet" onPress={saveProfile} loading={saving} />
				</Card>

				{/* Security & Password */}
				<Card>
					<Text style={styles.cardTitle}>Güvenlik</Text>

					<TextField
						label="Mevcut şifre"
						placeholder="Mevcut şifre"
						value={currentPassword}
						onChangeText={setCurrentPassword}
						secureTextEntry
					/>
					<TextField
						label="Yeni şifre"
						placeholder="En az 8 karakter"
						value={newPassword}
						onChangeText={setNewPassword}
						secureTextEntry
					/>

					<Button
						title="Şifreyi değiştir"
						variant="secondary"
						onPress={changePassword}
						loading={changingPassword}
					/>
				</Card>

				{/* Sign out */}
				<Pressable
					accessibilityRole="button"
					style={({ pressed }) => [styles.logout, pressed && styles.pressed]}
					onPress={confirmSignOut}
				>
					<Ionicons name="log-out-outline" size={20} color={colors.danger} />
					<Text style={styles.logoutText}>Çıkış yap</Text>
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
		padding: spacing.xl,
		gap: spacing.lg,
		paddingBottom: 48
	},
	heroHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: spacing.md,
		paddingTop: spacing.sm
	},
	heroText: {
		flex: 1,
		gap: 4
	},
	title: {
		fontSize: typography.hero,
		fontWeight: "800",
		letterSpacing: -0.8,
		color: colors.text
	},
	subtitle: {
		fontSize: typography.label,
		color: colors.muted
	},
	badgesRow: {
		flexDirection: "row",
		gap: spacing.xs,
		marginTop: 4
	},
	modePill: {
		paddingHorizontal: spacing.md,
		paddingVertical: 4,
		borderRadius: radius.pill,
		backgroundColor: colors.surfaceSubtle
	},
	modeText: {
		fontSize: typography.caption,
		fontWeight: "700",
		color: colors.text
	},
	avatar: {
		width: 64,
		height: 64,
		borderRadius: 32,
		backgroundColor: colors.primary,
		alignItems: "center",
		justifyContent: "center"
	},
	tilesRow: {
		flexDirection: "row",
		gap: spacing.sm
	},
	tile: {
		flex: 1,
		backgroundColor: colors.surfaceSubtle,
		borderRadius: radius.lg,
		paddingVertical: spacing.lg,
		alignItems: "center",
		justifyContent: "center",
		gap: 6
	},
	tileLabel: {
		fontSize: 13,
		fontWeight: "700",
		color: colors.text
	},
	pressed: {
		opacity: 0.7
	},
	cardHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: spacing.md
	},
	cardTitle: {
		fontSize: 18,
		fontWeight: "700",
		color: colors.text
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
		fontWeight: "700",
		color: colors.text
	},
	hint: {
		fontSize: typography.label,
		lineHeight: 19,
		color: colors.muted
	},
	menuRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md
	},
	menuIcon: {
		width: 42,
		height: 42,
		borderRadius: radius.md,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
	},
	menuTextCol: {
		flex: 1,
		gap: 2
	},
	menuTitle: {
		fontSize: 16,
		fontWeight: "700",
		color: colors.text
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
		minHeight: 52,
		borderRadius: radius.md,
		backgroundColor: colors.dangerSoft
	},
	logoutText: {
		color: colors.danger,
		fontSize: typography.body,
		fontWeight: "700"
	}
})

import { DEMO, demoEmail, driverEmail, demoPassword } from "@/lib/demo"
import { Button } from "@/components/ui/Button"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { Notice } from "@/components/ui/Notice"
import { TextField } from "@/components/ui/TextField"
import { useSession } from "@/contexts/SessionContext"
import api from "@/lib/api"
import { errorMessage } from "@/lib/errors"
import { isValidEmail } from "@/lib/validation"
import { colors, radius, spacing, typography } from "@/theme/tokens"
import type { AuthResponse } from "@/types/auth"
import { Ionicons } from "@expo/vector-icons"
import { Link } from "expo-router"
import { useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

export default function LoginScreen() {
	const { signIn } = useSession()

	const [email, setEmail] = useState(DEMO ? demoEmail : "")
	const [password, setPassword] = useState(DEMO ? demoPassword : "")
	const [showPassword, setShowPassword] = useState(false)
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState<string | null>(null)

	async function handleLogin() {
		if (!isValidEmail(email)) {
			setError("Geçerli bir e-posta adresi gir.")
			return
		}

		if (!password) {
			setError("Şifreni gir.")
			return
		}

		setLoading(true)
		setError(null)

		try {
			const response = await api.post<AuthResponse>("/api/auth/login", {
				email: email.trim(),
				password
			})

			await signIn(response.data.accessToken, response.data.refreshToken)
		} catch (requestError) {
			setError(errorMessage(requestError))
		} finally {
			setLoading(false)
		}
	}

	return (
		<SafeAreaView style={styles.safeArea}>
			<KeyboardScreen contentContainerStyle={styles.container}>
				<View style={styles.hero}>
					<View style={styles.brandBadge}>
						<Text style={styles.brandBadgeText}>rydr</Text>
					</View>
					<Text style={styles.title}>rydr ile yola çık</Text>
					<Text style={styles.subtitle}>
						{DEMO ? `Demo hesabını seç. Şifre · ${demoPassword}` : "Hesabına giriş yap."}
					</Text>
				</View>

				{DEMO && (
					<View style={styles.accounts}>
						{[demoEmail, driverEmail].map(account => {
							const selected = email.trim().toLowerCase() === account
							return (
								<Pressable key={account} accessibilityRole="radio"
									accessibilityState={{ checked: selected }} disabled={loading}
									style={[styles.account, selected && styles.selected]}
									onPress={() => { setEmail(account); setPassword(demoPassword); setError(null) }}>
									<Ionicons name={account === driverEmail ? "car-sport" : "person"}
										size={22} color={selected ? colors.primaryText : colors.accentBlue} />
									<Text style={[styles.accountText, selected && { color: colors.primaryText }]}>
										{account === driverEmail ? "Sürücü" : "Yolcu"}
									</Text>
								</Pressable>
							)
						})}
					</View>
				)}

				<View style={styles.form}>
					{error ? <Notice message={error} /> : null}

					<TextField
						label="E-posta"
						placeholder="name@example.com"
						value={email}
						onChangeText={setEmail}
						keyboardType="email-address"
						autoCapitalize="none"
						autoComplete="email"
						textContentType="emailAddress"
					/>

					<TextField
						label="Şifre"
						placeholder="Şifreni gir"
						value={password}
						onChangeText={setPassword}
						secureTextEntry={!showPassword}
						autoComplete="current-password"
						textContentType="password"
						trailing={
							<Pressable
								accessibilityRole="button"
								accessibilityLabel={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
								hitSlop={8}
								onPress={() => setShowPassword((visible) => !visible)}
							>
								<Ionicons
									name={showPassword ? "eye-off-outline" : "eye-outline"}
									size={20}
									color={colors.muted}
								/>
							</Pressable>
						}
					/>

					<Button
						title="Devam et"
						icon="arrow-forward"
						onPress={handleLogin}
						loading={loading}
					/>
				</View>

				<View style={styles.dividerRow}>
					<View style={styles.dividerLine} />
					<Text style={styles.dividerText}>veya</Text>
					<View style={styles.dividerLine} />
				</View>

				<Link href="/Register" asChild>
					<Pressable style={({ pressed }) => [styles.secondaryCta, pressed && styles.pressed]}>
						<Ionicons name="person-add-outline" size={18} color={colors.text} />
						<Text style={styles.secondaryCtaText}>rydr hesabı oluştur</Text>
					</Pressable>
				</Link>

				<Text style={styles.legal}>
					Güvenli bir yolculuk için alış noktanı sürücünle doğrula.
				</Text>
			</KeyboardScreen>
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({
	accounts: { flexDirection: "row", gap: spacing.sm },
	account: { flex: 1, flexDirection: "row", justifyContent: "center", alignItems: "center",
		gap: spacing.sm, paddingVertical: spacing.lg, backgroundColor: colors.surfaceSubtle, borderRadius: radius.md },
	selected: { backgroundColor: colors.accentBlue },
	accountText: { fontWeight: "700", color: colors.text, fontSize: 16 },
	safeArea: {
		flex: 1,
		backgroundColor: colors.background
	},
	container: {
		flexGrow: 1,
		padding: spacing.xxl,
		justifyContent: "center",
		gap: spacing.xl
	},
	hero: {
		gap: spacing.sm
	},
	brandBadge: {
		alignSelf: "flex-start",
		backgroundColor: colors.primary,
		paddingHorizontal: 14,
		paddingVertical: 8,
		borderRadius: radius.md,
		marginBottom: spacing.sm
	},
	brandBadgeText: {
		fontSize: 22,
		fontWeight: "800",
		letterSpacing: -0.8,
		color: colors.primaryText
	},
	title: {
		fontSize: typography.hero,
		fontWeight: "800",
		letterSpacing: -0.9,
		color: colors.text
	},
	subtitle: {
		fontSize: typography.body,
		lineHeight: 22,
		color: colors.muted
	},
	form: {
		gap: spacing.md
	},
	dividerRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md
	},
	dividerLine: {
		flex: 1,
		height: 1,
		backgroundColor: colors.border
	},
	dividerText: {
		fontSize: typography.label,
		color: colors.subtle,
		fontWeight: "600"
	},
	secondaryCta: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: spacing.sm,
		minHeight: 52,
		borderRadius: radius.md,
		backgroundColor: colors.surfaceSubtle
	},
	secondaryCtaText: {
		fontSize: 15,
		fontWeight: "700",
		color: colors.text
	},
	pressed: {
		opacity: 0.72
	},
	legal: {
		fontSize: typography.caption,
		lineHeight: 18,
		color: colors.subtle,
		textAlign: "center"
	}
})

import { Button } from "@/components/ui/Button"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { Notice } from "@/components/ui/Notice"
import { TextField } from "@/components/ui/TextField"
import { useSession } from "@/contexts/SessionContext"
import api from "@/lib/api"
import { errorMessage } from "@/lib/errors"
import {
	isValidCountryCode,
	isValidEmail,
	isValidPassword,
	isValidPhoneNumber
} from "@/lib/validation"
import { colors, radius, spacing, typography } from "@/theme/tokens"
import type { AuthResponse } from "@/types/auth"
import { Ionicons } from "@expo/vector-icons"
import { Link } from "expo-router"
import { useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

export default function RegisterScreen() {
	const { signIn } = useSession()

	const [firstName, setFirstName] = useState("")
	const [lastName, setLastName] = useState("")
	const [email, setEmail] = useState("")
	const [password, setPassword] = useState("")
	const [countryCode, setCountryCode] = useState("+90")
	const [phoneNumber, setPhoneNumber] = useState("")
	const [showPassword, setShowPassword] = useState(false)
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState<string | null>(null)

	function validate(): string | null {
		if (!firstName.trim() || !lastName.trim()) {
			return "Ad ve soyad gerekli."
		}
		if (!isValidEmail(email)) {
			return "Geçerli bir e-posta adresi gir."
		}
		if (!isValidPassword(password)) {
			return "Şifre 8–72 karakter olmalı."
		}
		if (!isValidCountryCode(countryCode)) {
			return "Ülke kodunu +90 biçiminde gir."
		}
		if (!isValidPhoneNumber(phoneNumber)) {
			return "Telefon numarası 7–15 rakam olmalı."
		}
		return null
	}

	async function handleRegister() {
		const validationError = validate()
		if (validationError) {
			setError(validationError)
			return
		}

		setLoading(true)
		setError(null)

		try {
			const response = await api.post<AuthResponse>("/api/auth/register", {
				firstName: firstName.trim(),
				lastName: lastName.trim(),
				email: email.trim(),
				password,
				countryCode: countryCode.trim(),
				phoneNumber: phoneNumber.trim()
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
					<Text style={styles.title}>Hesabını oluştur</Text>
					<Text style={styles.subtitle}>
						Yolcu hesabını oluştur ve araç çağır.
					</Text>
				</View>

				<View style={styles.form}>
					{error ? <Notice message={error} /> : null}

					<View style={styles.row}>
						<TextField
							containerStyle={styles.half}
							label="Ad"
							placeholder="Ad"
							value={firstName}
							onChangeText={setFirstName}
							autoCapitalize="words"
							textContentType="givenName"
						/>
						<TextField
							containerStyle={styles.half}
							label="Soyad"
							placeholder="Soyad"
							value={lastName}
							onChangeText={setLastName}
							autoCapitalize="words"
							textContentType="familyName"
						/>
					</View>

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
						placeholder="8–72 karakter"
						value={password}
						onChangeText={setPassword}
						secureTextEntry={!showPassword}
						autoComplete="new-password"
						textContentType="newPassword"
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

					<View style={styles.row}>
						<TextField
							containerStyle={styles.countryCode}
							label="Kod"
							placeholder="+90"
							value={countryCode}
							onChangeText={setCountryCode}
							keyboardType="phone-pad"
						/>
						<TextField
							containerStyle={styles.phoneNumber}
							label="Cep telefonu"
							placeholder="555 000 00 00"
							value={phoneNumber}
							onChangeText={setPhoneNumber}
							keyboardType="phone-pad"
							textContentType="telephoneNumber"
						/>
					</View>

					<Button
						title="Hesap oluştur"
						icon="arrow-forward"
						onPress={handleRegister}
						loading={loading}
					/>
				</View>

				<Link href="/Login" asChild>
					<Pressable style={({ pressed }) => [styles.secondaryCta, pressed && styles.pressed]}>
						<Text style={styles.secondaryCtaText}>Hesabın var mı? Giriş yap</Text>
					</Pressable>
				</Link>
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
		flexGrow: 1,
		padding: spacing.xxl,
		justifyContent: "center",
		gap: spacing.xl,
		paddingBottom: 48
	},
	hero: {
		gap: spacing.xs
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
		fontSize: typography.title,
		fontWeight: "800",
		letterSpacing: -0.8,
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
	row: {
		flexDirection: "row",
		gap: spacing.sm
	},
	half: {
		flex: 1
	},
	countryCode: {
		width: 88
	},
	phoneNumber: {
		flex: 1
	},
	secondaryCta: {
		alignItems: "center",
		justifyContent: "center",
		minHeight: 48,
		borderRadius: radius.md,
		backgroundColor: colors.surfaceSubtle
	},
	secondaryCtaText: {
		fontSize: 14,
		fontWeight: "700",
		color: colors.text
	},
	pressed: {
		opacity: 0.72
	}
})

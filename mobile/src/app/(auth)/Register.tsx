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
import { colors, spacing, typography } from "@/theme/tokens"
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
			return "First and last name are required."
		}
		if (!isValidEmail(email)) {
			return "Enter a valid email address."
		}
		if (!isValidPassword(password)) {
			return "Password must be 8–72 characters."
		}
		if (!isValidCountryCode(countryCode)) {
			return "Country code must look like +90."
		}
		if (!isValidPhoneNumber(phoneNumber)) {
			return "Phone number must contain 7–15 digits."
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
				<Text style={styles.brand}>rydr</Text>
				<Text style={styles.title}>Create an account.</Text>
				<Text style={styles.subtitle}>Ride now, drive later.</Text>

				<View style={styles.form}>
					{error ? <Notice message={error} /> : null}

					<View style={styles.row}>
						<TextField
							containerStyle={styles.half}
							label="First name"
							placeholder="First name"
							value={firstName}
							onChangeText={setFirstName}
							autoCapitalize="words"
							textContentType="givenName"
						/>
						<TextField
							containerStyle={styles.half}
							label="Last name"
							placeholder="Last name"
							value={lastName}
							onChangeText={setLastName}
							autoCapitalize="words"
							textContentType="familyName"
						/>
					</View>

					<TextField
						label="Email"
						placeholder="you@example.com"
						value={email}
						onChangeText={setEmail}
						keyboardType="email-address"
						autoCapitalize="none"
						autoComplete="email"
						textContentType="emailAddress"
					/>

					<TextField
						label="Password"
						placeholder="8–72 characters"
						value={password}
						onChangeText={setPassword}
						secureTextEntry={!showPassword}
						autoComplete="new-password"
						textContentType="newPassword"
						trailing={
							<Pressable
								accessibilityRole="button"
								accessibilityLabel={showPassword ? "Hide password" : "Show password"}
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
							label="Code"
							placeholder="+90"
							value={countryCode}
							onChangeText={setCountryCode}
							keyboardType="phone-pad"
						/>
						<TextField
							containerStyle={styles.phoneNumber}
							label="Phone number"
							placeholder="555 000 00 00"
							value={phoneNumber}
							onChangeText={setPhoneNumber}
							keyboardType="phone-pad"
							textContentType="telephoneNumber"
						/>
					</View>

					<Button title="Create account" onPress={handleRegister} loading={loading} />
				</View>

				<Link href="/login" style={styles.link}>
					Already have an account? Sign in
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
		paddingBottom: 48
	},
	brand: {
		fontSize: 22,
		fontWeight: "800",
		letterSpacing: -0.6,
		color: colors.text,
		marginBottom: spacing.xl
	},
	title: {
		fontSize: typography.title,
		fontWeight: "700",
		letterSpacing: -0.5,
		color: colors.text,
		marginBottom: spacing.xs
	},
	subtitle: {
		fontSize: typography.body,
		lineHeight: 22,
		color: colors.muted,
		marginBottom: spacing.xxl
	},
	form: {
		gap: spacing.lg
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
	link: {
		marginTop: spacing.xl,
		textAlign: "center",
		fontSize: 14,
		fontWeight: "600",
		color: colors.text
	}
})

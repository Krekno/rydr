import { Button } from "@/components/ui/Button"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { Notice } from "@/components/ui/Notice"
import { TextField } from "@/components/ui/TextField"
import { useSession } from "@/contexts/SessionContext"
import api from "@/lib/api"
import { errorMessage } from "@/lib/errors"
import { isValidEmail } from "@/lib/validation"
import { colors, spacing, typography } from "@/theme/tokens"
import type { AuthResponse } from "@/types/auth"
import { Ionicons } from "@expo/vector-icons"
import { Link } from "expo-router"
import { useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

export default function LoginScreen() {
	const { signIn } = useSession()

	const [email, setEmail] = useState("")
	const [password, setPassword] = useState("")
	const [showPassword, setShowPassword] = useState(false)
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState<string | null>(null)

	async function handleLogin() {
		if (!isValidEmail(email)) {
			setError("Enter a valid email address.")
			return
		}

		if (!password) {
			setError("Enter your password.")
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
				<Text style={styles.brand}>rydr</Text>
				<Text style={styles.title}>Welcome back.</Text>
				<Text style={styles.subtitle}>Sign in to request or drive a ride.</Text>

				<View style={styles.form}>
					{error ? <Notice message={error} /> : null}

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
						placeholder="Your password"
						value={password}
						onChangeText={setPassword}
						secureTextEntry={!showPassword}
						autoComplete="current-password"
						textContentType="password"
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

					<Button title="Sign in" onPress={handleLogin} loading={loading} />
				</View>

				<Link href="/register" style={styles.link}>
					New to rydr? Create an account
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
		justifyContent: "center"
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
	link: {
		marginTop: spacing.xl,
		textAlign: "center",
		fontSize: 14,
		fontWeight: "600",
		color: colors.text
	}
})

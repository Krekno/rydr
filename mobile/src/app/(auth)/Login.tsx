import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { useSession } from "@/contexts/SessionContext"
import api from "@/lib/api"
import { errorMessage } from "@/lib/errors"
import { isValidEmail } from "@/lib/validation"
import type { AuthResponse } from "@/types/auth"
import { Link } from "expo-router"
import { useState } from "react"
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	TextInput
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

export default function LoginScreen() {
	const { signIn } = useSession()

	const [email, setEmail] = useState("")
	const [password, setPassword] = useState("")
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
				<Text style={styles.eyebrow}>RYDR</Text>
				<Text style={styles.title}>Welcome back.</Text>
				<Text style={styles.subtitle}>Sign in to request or drive a ride.</Text>

				{error ? <Text style={styles.error}>{error}</Text> : null}

				<TextInput
					style={styles.input}
					placeholder="Email address"
					value={email}
					onChangeText={setEmail}
					keyboardType="email-address"
					autoCapitalize="none"
					autoComplete="email"
					textContentType="emailAddress"
				/>

				<TextInput
					style={styles.input}
					placeholder="Password"
					value={password}
					onChangeText={setPassword}
					secureTextEntry
					autoComplete="current-password"
					textContentType="password"
				/>

				<Pressable
					style={[styles.button, loading && styles.buttonDisabled]}
					onPress={handleLogin}
					disabled={loading}
				>
					{loading ? (
						<ActivityIndicator color="#fff" />
					) : (
						<Text style={styles.buttonText}>Sign in</Text>
					)}
				</Pressable>

				<Link href="/register" style={styles.link}>
					Don&apos;t have an account? Register
				</Link>
			</KeyboardScreen>
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: "#fff"
	},
	container: {
		flexGrow: 1,
		padding: 24,
		justifyContent: "center"
	},
	eyebrow: {
		fontSize: 12,
		fontWeight: "700",
		letterSpacing: 2,
		color: "#208AEF",
		marginBottom: 10
	},
	title: {
		fontSize: 34,
		fontWeight: "700",
		color: "#111",
		marginBottom: 8
	},
	subtitle: {
		fontSize: 16,
		color: "#5C6270",
		marginBottom: 28
	},
	input: {
		borderWidth: 1,
		borderColor: "#DDE1E7",
		borderRadius: 12,
		paddingHorizontal: 16,
		paddingVertical: 15,
		marginBottom: 14,
		fontSize: 16,
		backgroundColor: "#FBFCFD"
	},
	button: {
		backgroundColor: "#111",
		paddingVertical: 17,
		borderRadius: 12,
		alignItems: "center",
		marginTop: 6
	},
	buttonDisabled: {
		opacity: 0.6
	},
	buttonText: {
		color: "#fff",
		fontSize: 16,
		fontWeight: "600"
	},
	link: {
		marginTop: 24,
		textAlign: "center",
		fontSize: 15,
		color: "#208AEF"
	},
	error: {
		color: "#C62828",
		fontSize: 14,
		lineHeight: 20,
		marginBottom: 16
	}
})

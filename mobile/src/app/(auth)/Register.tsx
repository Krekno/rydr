import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { useSession } from "@/contexts/SessionContext"
import api from "@/lib/api"
import { errorMessage } from "@/lib/errors"
import {
	isValidCountryCode,
	isValidEmail,
	isValidPassword,
	isValidPhoneNumber
} from "@/lib/validation"
import type { AuthResponse } from "@/types/auth"
import { Link } from "expo-router"
import { useState } from "react"
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	View
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

export default function RegisterScreen() {
	const { signIn } = useSession()

	const [firstName, setFirstName] = useState("")
	const [lastName, setLastName] = useState("")
	const [email, setEmail] = useState("")
	const [password, setPassword] = useState("")
	const [countryCode, setCountryCode] = useState("+90")
	const [phoneNumber, setPhoneNumber] = useState("")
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
					<Text style={styles.eyebrow}>RYDR</Text>
					<Text style={styles.title}>Create an account.</Text>
					<Text style={styles.subtitle}>Ride now, drive later.</Text>

					{error ? <Text style={styles.error}>{error}</Text> : null}

					<View style={styles.row}>
						<TextInput
							style={[styles.input, styles.half]}
							placeholder="First name"
							value={firstName}
							onChangeText={setFirstName}
							autoCapitalize="words"
							textContentType="givenName"
						/>
						<TextInput
							style={[styles.input, styles.half]}
							placeholder="Last name"
							value={lastName}
							onChangeText={setLastName}
							autoCapitalize="words"
							textContentType="familyName"
						/>
					</View>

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
						placeholder="Password (8–72 characters)"
						value={password}
						onChangeText={setPassword}
						secureTextEntry
						autoComplete="new-password"
						textContentType="newPassword"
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
							textContentType="telephoneNumber"
						/>
					</View>

					<Pressable
						style={[styles.button, loading && styles.buttonDisabled]}
						onPress={handleRegister}
						disabled={loading}
					>
						{loading ? (
							<ActivityIndicator color="#fff" />
						) : (
							<Text style={styles.buttonText}>Register</Text>
						)}
					</Pressable>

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
		fontSize: 32,
		fontWeight: "700",
		color: "#111",
		marginBottom: 8
	},
	subtitle: {
		fontSize: 16,
		color: "#5C6270",
		marginBottom: 24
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
	row: {
		flexDirection: "row",
		gap: 10
	},
	half: {
		flex: 1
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

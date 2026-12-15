import { BackButton } from "@/components/ui/BackButton"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { Notice } from "@/components/ui/Notice"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { TextField } from "@/components/ui/TextField"
import {
	useAddCard,
	useBuyer,
	useCards,
	useDeleteCard,
	useSaveBuyer,
	useSetDefaultCard
} from "@/features/payment/queries"
import { confirmAction } from "@/lib/confirm"
import { errorMessage } from "@/lib/errors"
import { isValidEmail } from "@/lib/validation"
import { colors, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { router, useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

const GSM_PATTERN = /^\+?[0-9]{10,15}$/

function formatCardNumber(value: string): string {
	return value
		.replace(/\D/g, "")
		.slice(0, 19)
		.replace(/(\d{4})(?=\d)/g, "$1 ")
}

export default function CardsScreen() {
	const buyerQuery = useBuyer()
	const buyer = buyerQuery.data
	const cardsQuery = useCards(Boolean(buyer))
	const saveBuyer = useSaveBuyer()
	const addCard = useAddCard()
	const setDefault = useSetDefaultCard()
	const deleteCard = useDeleteCard()

	const [buyerName, setBuyerName] = useState("")
	const [buyerSurname, setBuyerSurname] = useState("")
	const [identityNumber, setIdentityNumber] = useState("")
	const [buyerEmail, setBuyerEmail] = useState("")
	const [gsmNumber, setGsmNumber] = useState("")
	const [city, setCity] = useState("")
	const [country, setCountry] = useState("Turkey")
	const [registrationAddress, setRegistrationAddress] = useState("")

	const [cardAlias, setCardAlias] = useState("Personal")
	const [expireYear, setExpireYear] = useState("")
	const [expireMonth, setExpireMonth] = useState("")
	const [cardNumber, setCardNumber] = useState("")
	const [cardHolderName, setCardHolderName] = useState("")
	const [error, setError] = useState<string | null>(null)
	const [success, setSuccess] = useState<string | null>(null)

	const refetchBuyer = buyerQuery.refetch
	const refetchCards = cardsQuery.refetch
	const hasBuyer = Boolean(buyer)

	useFocusEffect(
		useCallback(() => {
			void refetchBuyer()
			if (hasBuyer) {
				void refetchCards()
			}
		}, [refetchBuyer, refetchCards, hasBuyer])
	)

	function goBack() {
		if (router.canGoBack()) {
			router.back()
		} else {
			router.replace("/payment")
		}
	}

	function submitBuyer() {
		if (!buyerName.trim() || !buyerSurname.trim() || !identityNumber.trim()) {
			setError("Name, surname, and identity number are required.")
			return
		}

		if (!isValidEmail(buyerEmail)) {
			setError("Enter a valid buyer email.")
			return
		}

		if (gsmNumber.trim() && !GSM_PATTERN.test(gsmNumber.trim())) {
			setError("GSM number must contain 10–15 digits and may start with +.")
			return
		}

		setError(null)
		setSuccess(null)
		saveBuyer.mutate(
			{
				name: buyerName.trim(),
				surname: buyerSurname.trim(),
				identityNumber: identityNumber.trim(),
				email: buyerEmail.trim(),
				gsmNumber: gsmNumber.trim() || undefined,
				city: city.trim() || undefined,
				country: country.trim() || undefined,
				registrationAddress: registrationAddress.trim() || undefined
			},
			{
				onSuccess: () => setSuccess("Buyer profile saved."),
				onError: (mutationError) => setError(errorMessage(mutationError))
			}
		)
	}

	function submitCard() {
		if (
			!cardAlias.trim() ||
			!expireYear.trim() ||
			!expireMonth.trim() ||
			!cardNumber.trim() ||
			!cardHolderName.trim()
		) {
			setError("Fill in every card field.")
			return
		}

		const month = Number(expireMonth)

		if (!Number.isInteger(month) || month < 1 || month > 12) {
			setError("Expiry month must be between 1 and 12.")
			return
		}

		if (!/^[0-9]{13,19}$/.test(cardNumber.replace(/\s/g, ""))) {
			setError("Card number must contain 13–19 digits.")
			return
		}

		setError(null)
		setSuccess(null)
		addCard.mutate(
			{
				cardAlias: cardAlias.trim(),
				expireYear: expireYear.trim(),
				expireMonth: String(month).padStart(2, "0"),
				cardNumber: cardNumber.replace(/\s/g, ""),
				cardHolderName: cardHolderName.trim()
			},
			{
				onSuccess: () => {
					setSuccess("Card added and marked as default.")
					setCardNumber("")
					setCardHolderName("")
					setExpireYear("")
					setExpireMonth("")
				},
				onError: (mutationError) => setError(errorMessage(mutationError))
			}
		)
	}

	async function confirmDeleteCard(cardId: string) {
		const confirmed = await confirmAction(
			"Delete card",
			"Remove this card from your account?",
			"Delete",
			true
		)

		if (!confirmed) {
			return
		}

		setError(null)
		deleteCard.mutate(cardId, {
			onError: (mutationError) => setError(errorMessage(mutationError))
		})
	}

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<BackButton onPress={goBack} />
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
				<View style={styles.titleBlock}>
					<Text style={styles.title}>Cards & buyer</Text>
					<Text style={styles.subtitle}>
						Payments are charged automatically to your default card when a trip
						completes.
					</Text>
				</View>

				{error ? <Notice message={error} /> : null}
				{success ? <Notice tone="success" message={success} /> : null}

				{buyerQuery.isLoading ? (
					<LoadingState message="Loading buyer profile…" />
				) : buyerQuery.isError ? (
					<ErrorState
						message={errorMessage(buyerQuery.error)}
						onRetry={() => buyerQuery.refetch()}
					/>
				) : buyer ? (
					<>
						<Card>
							<View style={styles.cardHeader}>
								<View style={styles.iconCircle}>
									<Ionicons name="person-outline" size={18} color={colors.text} />
								</View>
								<Text style={styles.cardTitle}>Buyer profile</Text>
							</View>
							<View style={styles.row}>
								<Text style={styles.label}>Name</Text>
								<Text style={styles.value}>
									{buyer.name} {buyer.surname}
								</Text>
							</View>
							<View style={styles.row}>
								<Text style={styles.label}>Email</Text>
								<Text style={styles.value}>{buyer.email}</Text>
							</View>
							{buyer.gsmNumber ? (
								<View style={styles.row}>
									<Text style={styles.label}>GSM</Text>
									<Text style={styles.value}>{buyer.gsmNumber}</Text>
								</View>
							) : null}
						</Card>

						<Card>
							<Text style={styles.cardTitle}>Add card</Text>
							<TextField
								label="Card alias"
								placeholder="Personal"
								value={cardAlias}
								onChangeText={setCardAlias}
							/>
							<TextField
								label="Card holder"
								placeholder="Name on card"
								value={cardHolderName}
								onChangeText={setCardHolderName}
								autoCapitalize="characters"
							/>
							<TextField
								label="Card number"
								placeholder="0000 0000 0000 0000"
								value={cardNumber}
								onChangeText={(value) => setCardNumber(formatCardNumber(value))}
								keyboardType="number-pad"
							/>
							<View style={styles.rowInputs}>
								<TextField
									containerStyle={styles.flex}
									label="Month"
									placeholder="MM"
									value={expireMonth}
									onChangeText={setExpireMonth}
									keyboardType="number-pad"
									maxLength={2}
								/>
								<TextField
									containerStyle={styles.flex}
									label="Year"
									placeholder="YYYY"
									value={expireYear}
									onChangeText={setExpireYear}
									keyboardType="number-pad"
									maxLength={4}
								/>
							</View>
							<Button
								title="Add card"
								icon="add-outline"
								onPress={submitCard}
								loading={addCard.isPending}
							/>
							<Text style={styles.hint}>
								New cards become the default automatically. Use “Set default” to
								switch later.
							</Text>
						</Card>

						{cardsQuery.isLoading ? (
							<LoadingState message="Loading cards…" />
						) : cardsQuery.isError ? (
							<ErrorState
								message={errorMessage(cardsQuery.error)}
								onRetry={() => cardsQuery.refetch()}
							/>
						) : cardsQuery.data?.length ? (
							cardsQuery.data.map((card) => (
								<Card key={card.id}>
									<View style={styles.cardHeader}>
										<View style={styles.iconCircle}>
											<Ionicons
												name="card-outline"
												size={18}
												color={colors.text}
											/>
										</View>
										<View style={styles.cardIdentity}>
											<Text style={styles.cardTitle}>•••• {card.lastFour}</Text>
											<Text style={styles.muted}>{card.alias}</Text>
										</View>
										{card.isDefault ? (
											<View style={styles.defaultBadge}>
												<Text style={styles.defaultText}>Default</Text>
											</View>
										) : null}
									</View>
									<View style={styles.cardActions}>
										{!card.isDefault ? (
											<Button
												title="Set default"
												variant="secondary"
												size="sm"
												style={styles.flex}
												loading={setDefault.isPending && setDefault.variables === card.id}
												onPress={() =>
													setDefault.mutate(card.id, {
														onError: (mutationError) =>
															setError(errorMessage(mutationError))
													})
												}
											/>
										) : null}
										<Button
											title="Delete"
											variant="secondary"
											size="sm"
											style={styles.flex}
											loading={deleteCard.isPending && deleteCard.variables === card.id}
											onPress={() => {
												void confirmDeleteCard(card.id)
											}}
										/>
									</View>
								</Card>
							))
						) : (
							<EmptyState
								icon="card-outline"
								title="No cards"
								message="Add a card before requesting a paid ride."
							/>
						)}
					</>
				) : (
					<Card>
						<Text style={styles.cardTitle}>Buyer profile required</Text>
						<Text style={styles.hint}>
							Add your billing details before adding a card.
						</Text>
						<TextField
							label="Name"
							placeholder="Name"
							value={buyerName}
							onChangeText={setBuyerName}
						/>
						<TextField
							label="Surname"
							placeholder="Surname"
							value={buyerSurname}
							onChangeText={setBuyerSurname}
						/>
						<TextField
							label="Identity number"
							placeholder="Identity number"
							value={identityNumber}
							onChangeText={setIdentityNumber}
							keyboardType="number-pad"
						/>
						<TextField
							label="Email"
							placeholder="you@example.com"
							value={buyerEmail}
							onChangeText={setBuyerEmail}
							keyboardType="email-address"
							autoCapitalize="none"
						/>
						<TextField
							label="GSM number (optional)"
							placeholder="+90 555 000 00 00"
							value={gsmNumber}
							onChangeText={setGsmNumber}
							keyboardType="phone-pad"
						/>
						<TextField
							label="City"
							placeholder="City"
							value={city}
							onChangeText={setCity}
						/>
						<TextField
							label="Country"
							placeholder="Country"
							value={country}
							onChangeText={setCountry}
						/>
						<TextField
							label="Registration address"
							placeholder="Registration address"
							value={registrationAddress}
							onChangeText={setRegistrationAddress}
							multiline
						/>
						<Button
							title="Save buyer profile"
							onPress={submitBuyer}
							loading={saveBuyer.isPending}
						/>
					</Card>
				)}
			</KeyboardScreen>
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: colors.background
	},
	header: {
		paddingHorizontal: spacing.xxl,
		paddingTop: spacing.xs
	},
	container: {
		padding: spacing.xxl,
		gap: spacing.lg,
		paddingBottom: 48
	},
	titleBlock: {
		gap: spacing.xs
	},
	title: {
		fontSize: typography.title,
		fontWeight: "700",
		letterSpacing: -0.5,
		color: colors.text
	},
	subtitle: {
		fontSize: typography.body,
		lineHeight: 22,
		color: colors.muted
	},
	cardHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md
	},
	cardIdentity: {
		flex: 1,
		gap: 2
	},
	iconCircle: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: colors.surfaceMuted,
		alignItems: "center",
		justifyContent: "center"
	},
	cardTitle: {
		fontSize: typography.heading,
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
		flex: 1,
		textAlign: "right",
		fontSize: typography.label,
		fontWeight: "600",
		color: colors.text
	},
	muted: {
		fontSize: typography.label,
		color: colors.muted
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
	defaultBadge: {
		paddingHorizontal: spacing.sm,
		paddingVertical: spacing.xs,
		borderRadius: 999,
		backgroundColor: colors.surfaceMuted
	},
	defaultText: {
		fontSize: typography.caption,
		fontWeight: "700",
		color: colors.text
	},
	cardActions: {
		flexDirection: "row",
		gap: spacing.sm,
		marginTop: spacing.xs
	}
})

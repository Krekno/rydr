import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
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
import { errorMessage } from "@/lib/errors"
import { isValidEmail } from "@/lib/validation"
import { router, useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { colors, spacing, typography } from "@/theme/tokens"

const GSM_PATTERN = /^\+?[0-9]{10,15}$/

export default function CardsScreen() {
	const buyerQuery = useBuyer()
	const cardsQuery = useCards(Boolean(buyerQuery.data))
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

	useFocusEffect(
		useCallback(() => {
			void refetchBuyer()
			void refetchCards()
		}, [refetchBuyer, refetchCards])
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

	const buyer = buyerQuery.data

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<Button title="Back" variant="ghost" onPress={goBack} />
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
					<Text style={styles.title}>Cards & buyer</Text>
					<Text style={styles.subtitle}>
						Payments are charged automatically to your default card when a trip
						completes.
					</Text>

					{error ? <Text style={styles.error}>{error}</Text> : null}
					{success ? <Text style={styles.success}>{success}</Text> : null}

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
								<Text style={styles.cardTitle}>Buyer profile</Text>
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
									placeholder="Card alias"
									value={cardAlias}
									onChangeText={setCardAlias}
								/>
								<TextField
									placeholder="Card holder"
									value={cardHolderName}
									onChangeText={setCardHolderName}
								/>
								<TextField
									placeholder="Card number"
									value={cardNumber}
									onChangeText={setCardNumber}
									keyboardType="number-pad"
								/>
								<View style={styles.rowInputs}>
									<TextField
										style={styles.flex}
										placeholder="Expiry month"
										value={expireMonth}
										onChangeText={setExpireMonth}
										keyboardType="number-pad"
									/>
									<TextField
										style={styles.flex}
										placeholder="Expiry year"
										value={expireYear}
										onChangeText={setExpireYear}
										keyboardType="number-pad"
									/>
								</View>
								<Button
									title="Add card"
									onPress={submitCard}
									loading={addCard.isPending}
								/>
								<Text style={styles.hint}>
									New cards become the default automatically. Use “Set default”
									to switch later.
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
										<View style={styles.row}>
											<Text style={styles.cardTitle}>•••• {card.lastFour}</Text>
											<Text style={styles.value}>
												{card.isDefault ? "Default" : ""}
											</Text>
										</View>
										<Text style={styles.muted}>{card.alias}</Text>
										{!card.isDefault ? (
											<Button
												title="Set default"
												variant="secondary"
												onPress={() =>
													setDefault.mutate(card.id, {
														onError: (mutationError) =>
															setError(errorMessage(mutationError))
													})
												}
											/>
										) : null}
										<Button
											title="Delete card"
											variant="secondary"
											onPress={() =>
												deleteCard.mutate(card.id, {
													onError: (mutationError) =>
														setError(errorMessage(mutationError))
												})
											}
										/>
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
							<Text style={styles.muted}>
								Add your billing details before adding a card.
							</Text>
							<TextField
								placeholder="Name"
								value={buyerName}
								onChangeText={setBuyerName}
							/>
							<TextField
								placeholder="Surname"
								value={buyerSurname}
								onChangeText={setBuyerSurname}
							/>
							<TextField
								placeholder="Identity number"
								value={identityNumber}
								onChangeText={setIdentityNumber}
								keyboardType="number-pad"
							/>
							<TextField
								placeholder="Email"
								value={buyerEmail}
								onChangeText={setBuyerEmail}
								keyboardType="email-address"
								autoCapitalize="none"
							/>
							<TextField
								placeholder="GSM number (optional)"
								value={gsmNumber}
								onChangeText={setGsmNumber}
								keyboardType="phone-pad"
							/>
							<TextField
								placeholder="City"
								value={city}
								onChangeText={setCity}
							/>
							<TextField
								placeholder="Country"
								value={country}
								onChangeText={setCountry}
							/>
							<TextField
								placeholder="Registration address"
								value={registrationAddress}
								onChangeText={setRegistrationAddress}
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
		paddingHorizontal: spacing.md,
		paddingTop: spacing.xs
	},
	container: {
		padding: spacing.xxl,
		gap: spacing.lg,
		paddingBottom: 48
	},
	title: {
		fontSize: typography.title,
		fontWeight: "700",
		color: colors.text
	},
	subtitle: {
		fontSize: typography.body,
		lineHeight: 21,
		color: colors.muted,
		marginTop: -spacing.sm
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
		color: colors.subtle
	},
	value: {
		fontSize: typography.body,
		fontWeight: "600",
		color: colors.text
	},
	muted: {
		fontSize: typography.body,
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
	error: {
		color: colors.danger,
		fontSize: typography.body
	},
	success: {
		color: colors.success,
		fontSize: typography.body
	}
})

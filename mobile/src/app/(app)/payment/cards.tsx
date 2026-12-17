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
import { colors, radius, spacing, typography } from "@/theme/tokens"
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
	const [country, setCountry] = useState("Türkiye")
	const [registrationAddress, setRegistrationAddress] = useState("")

	const [cardAlias, setCardAlias] = useState("Kişisel")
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
			setError("Ad, soyad ve kimlik numarası gerekli.")
			return
		}

		if (!isValidEmail(buyerEmail)) {
			setError("Geçerli bir e-posta gir.")
			return
		}

		if (gsmNumber.trim() && !GSM_PATTERN.test(gsmNumber.trim())) {
			setError("Telefon numarası 10–15 rakam olmalı ve + ile başlayabilir.")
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
				onSuccess: () => setSuccess("Fatura bilgilerin kaydedildi."),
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
			setError("Tüm kart bilgilerini gir.")
			return
		}

		const month = Number(expireMonth)

		if (!Number.isInteger(month) || month < 1 || month > 12) {
			setError("Son kullanma ayı 1 ile 12 arasında olmalı.")
			return
		}

		if (!/^[0-9]{13,19}$/.test(cardNumber.replace(/\s/g, ""))) {
			setError("Kart numarası 13–19 rakam olmalı.")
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
					setSuccess("Kart eklendi ve varsayılan olarak ayarlandı.")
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
			"Kartı sil",
			"Bu kartı hesabından kaldırmak istiyor musun?",
			"Sil",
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
				<Text style={styles.headerTitle}>Ödeme yöntemleri</Text>
				<View style={styles.headerSpacer} />
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
				<Text style={styles.subtitle}>
					Yolculuk ücreti varsayılan kartından otomatik alınır.
				</Text>

				{error ? <Notice message={error} /> : null}
				{success ? <Notice tone="success" message={success} /> : null}

				{buyerQuery.isLoading ? (
					<LoadingState message="Fatura bilgileri yükleniyor…" />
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
									<Ionicons name="person" size={18} color={colors.text} />
								</View>
								<Text style={styles.cardTitle}>Fatura bilgileri</Text>
							</View>
							<View style={styles.row}>
								<Text style={styles.label}>Ad</Text>
								<Text style={styles.value}>
									{buyer.name} {buyer.surname}
								</Text>
							</View>
							<View style={styles.row}>
								<Text style={styles.label}>E-posta</Text>
								<Text style={styles.value}>{buyer.email}</Text>
							</View>
							{buyer.gsmNumber ? (
								<View style={styles.row}>
									<Text style={styles.label}>GSM</Text>
									<Text style={styles.value}>{buyer.gsmNumber}</Text>
								</View>
							) : null}
						</Card>

						<Text style={styles.sectionTitle}>Kayıtlı kartlar</Text>

						{cardsQuery.isLoading ? (
							<LoadingState message="Kartlar yükleniyor…" />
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
											<Ionicons name="card" size={18} color={colors.text} />
										</View>
										<View style={styles.cardIdentity}>
											<Text style={styles.cardTitle}>•••• {card.lastFour}</Text>
											<Text style={styles.muted}>{card.alias}</Text>
										</View>
										{card.isDefault ? (
											<View style={styles.defaultBadge}>
												<Text style={styles.defaultText}>Varsayılan</Text>
											</View>
										) : null}
									</View>
									<View style={styles.cardActions}>
										{!card.isDefault ? (
											<Button
												title="Varsayılan yap"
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
											title="Kaldır"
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
								title="Kayıtlı kart yok"
								message="Araç çağırmadan önce kart ekle."
							/>
						)}

						<Card>
							<Text style={styles.cardTitle}>Ödeme kartı ekle</Text>
							<TextField
								label="Kart adı"
								placeholder="Kişisel"
								value={cardAlias}
								onChangeText={setCardAlias}
							/>
							<TextField
								label="Kart sahibi"
								placeholder="Kart üzerindeki ad"
								value={cardHolderName}
								onChangeText={setCardHolderName}
								autoCapitalize="characters"
							/>
							<TextField
								label="Kart numarası"
								placeholder="0000 0000 0000 0000"
								value={cardNumber}
								onChangeText={(value) => setCardNumber(formatCardNumber(value))}
								keyboardType="number-pad"
							/>
							<View style={styles.rowInputs}>
								<TextField
									containerStyle={styles.flex}
									label="Ay"
									placeholder="MM"
									value={expireMonth}
									onChangeText={setExpireMonth}
									keyboardType="number-pad"
									maxLength={2}
								/>
								<TextField
									containerStyle={styles.flex}
									label="Yıl"
									placeholder="YYYY"
									value={expireYear}
									onChangeText={setExpireYear}
									keyboardType="number-pad"
									maxLength={4}
								/>
							</View>
							<Button
								title="Kart ekle"
								icon="add"
								onPress={submitCard}
								loading={addCard.isPending}
							/>
							<Text style={styles.hint}>
								Yeni kartın varsayılan ödeme yöntemin olur.
							</Text>
						</Card>
					</>
				) : (
					<Card>
						<Text style={styles.cardTitle}>Fatura bilgileri gerekli</Text>
						<Text style={styles.hint}>
							Kart kaydetmek için fatura bilgilerini gir.
						</Text>
						<TextField
							label="Ad"
							placeholder="Ad"
							value={buyerName}
							onChangeText={setBuyerName}
						/>
						<TextField
							label="Soyad"
							placeholder="Soyad"
							value={buyerSurname}
							onChangeText={setBuyerSurname}
						/>
						<TextField
							label="Kimlik numarası"
							placeholder="Kimlik numarası"
							value={identityNumber}
							onChangeText={setIdentityNumber}
							keyboardType="number-pad"
						/>
						<TextField
							label="E-posta"
							placeholder="name@example.com"
							value={buyerEmail}
							onChangeText={setBuyerEmail}
							keyboardType="email-address"
							autoCapitalize="none"
						/>
						<TextField
							label="Cep telefonu (isteğe bağlı)"
							placeholder="+90 555 000 00 00"
							value={gsmNumber}
							onChangeText={setGsmNumber}
							keyboardType="phone-pad"
						/>
						<TextField
							label="Şehir"
							placeholder="Şehir"
							value={city}
							onChangeText={setCity}
						/>
						<TextField
							label="Ülke"
							placeholder="Ülke"
							value={country}
							onChangeText={setCountry}
						/>
						<TextField
							label="Adres"
							placeholder="Adres"
							value={registrationAddress}
							onChangeText={setRegistrationAddress}
							multiline
						/>
						<Button
							title="Bilgileri kaydet"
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
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: spacing.lg,
		paddingVertical: spacing.sm,
		borderBottomWidth: 1,
		borderBottomColor: colors.border
	},
	headerTitle: {
		fontSize: 18,
		fontWeight: "700",
		color: colors.text
	},
	headerSpacer: {
		width: 44
	},
	container: {
		padding: spacing.xl,
		gap: spacing.lg,
		paddingBottom: 48
	},
	subtitle: {
		fontSize: typography.body,
		lineHeight: 22,
		color: colors.muted
	},
	sectionTitle: {
		fontSize: 18,
		fontWeight: "700",
		color: colors.text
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
		width: 38,
		height: 38,
		borderRadius: 19,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center"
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
		paddingVertical: 4,
		borderRadius: radius.pill,
		backgroundColor: colors.successSoft
	},
	defaultText: {
		fontSize: typography.caption,
		fontWeight: "700",
		color: colors.success
	},
	cardActions: {
		flexDirection: "row",
		gap: spacing.sm,
		marginTop: spacing.xs
	}
})

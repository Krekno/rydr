import { DEMO } from "@/lib/demo"
import { driverFor } from "@/lib/fleet"
import { BackButton } from "@/components/ui/BackButton"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { Notice } from "@/components/ui/Notice"
import { ErrorState, LoadingState } from "@/components/ui/StateView"
import { TextField } from "@/components/ui/TextField"
import {
	useCreateRating,
	useCustomerRatings,
	useDeleteRating,
	useUpdateRating
} from "@/features/ratings/queries"
import type { Rating } from "@/features/ratings/types"
import { useTrip } from "@/features/trips/queries"
import { errorMessage } from "@/lib/errors"
import { colors, spacing, typography } from "@/theme/tokens"
import type { Trip } from "@/types/trip"
import { Ionicons } from "@expo/vector-icons"
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

function RatingForm({ trip, existing }: { trip: Trip; existing: Rating | undefined }) {
	const createRating = useCreateRating()
	const updateRating = useUpdateRating()
	const deleteRating = useDeleteRating()
	const driver = DEMO ? driverFor(trip.driverId) : undefined
	const [comment, setComment] = useState(existing?.comment ?? "")
	const [error, setError] = useState<string | null>(null)
	const [success, setSuccess] = useState<string | null>(null)

	const busy =
		createRating.isPending || updateRating.isPending || deleteRating.isPending

	function submit() {
		if (!comment.trim()) {
			setSuccess(null)
			setError("Lütfen yorumunu yaz.")
			return
		}
		if (!trip.driverId) {
			setError("Bu yolculuğa sürücü atanmadı.")
			return
		}

		setError(null)
		setSuccess(null)

		if (existing) {
			updateRating.mutate(
				{ ratingId: existing.id, comment: comment.trim() },
				{
					onSuccess: () => setSuccess("Yorumun güncellendi."),
					onError: (mutationError) => setError(errorMessage(mutationError))
				}
			)
			return
		}

		createRating.mutate(
			{
				tripId: trip.id,
				driverId: trip.driverId,
				comment: comment.trim()
			},
			{
				onSuccess: () => setSuccess("Yorumun gönderildi."),
				onError: (mutationError) => setError(errorMessage(mutationError))
			}
		)
	}

	function remove() {
		if (!existing) {
			return
		}

		setError(null)

		deleteRating.mutate(existing.id, {
			onSuccess: () => router.back(),
			onError: (mutationError) => setError(errorMessage(mutationError))
		})
	}

	return (
		<>
			{error ? <Notice message={error} /> : null}
			{success ? <Notice tone="success" message={success} /> : null}

			<Card style={styles.ratingCard}>
				<View style={styles.heroBadge}>
					<Ionicons name={driver?.category === 2 ? "bicycle" : "car-sport"} size={26} color={colors.text} />
				</View>
				<Text style={styles.cardTitle}>{driver ? driver.firstName + " ile yolculuğun nasıldı?" : "Yolculuğun nasıldı?"}</Text>
				<Text style={styles.fareHint}>{Number(trip.fare).toFixed(2)} ₺</Text>


				<TextField
					label="Yorumun"
					placeholder="Rahat sürüş, temiz araç, iyi rota…"
					value={comment}
					onChangeText={setComment}
					multiline
					numberOfLines={3}
					maxLength={1000}
					style={styles.comment}
				/>

				<Button
					title={existing ? "Yorumu güncelle" : "Yorumu gönder"}
					onPress={submit}
					loading={busy}
				/>
				{existing ? (
					<Button
						title="Yorumu sil"
						variant="secondary"
						onPress={remove}
						loading={deleteRating.isPending}
					/>
				) : null}
			</Card>
		</>
	)
}

export default function RatingScreen() {
	const { tripId } = useLocalSearchParams<{ tripId: string }>()
	const tripQuery = useTrip(tripId)
	const ratingsQuery = useCustomerRatings()
	const trip = tripQuery.data
	const existing = ratingsQuery.data?.find((rating) => rating.tripId === tripId)

	function goBack() {
		if (router.canGoBack()) {
			router.back()
		} else {
			router.replace("/trips")
		}
	}

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<BackButton onPress={goBack} />
				<Text style={styles.headerTitle}>Yolculuk yorumu</Text>
				<View style={styles.headerSpacer} />
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
				{tripQuery.isLoading || ratingsQuery.isLoading ? (
					<LoadingState message="Yolculuk yükleniyor…" />
				) : tripQuery.isError || !trip ? (
					<ErrorState
						message={
							tripQuery.isError
								? errorMessage(tripQuery.error)
								: "Yolculuk bulunamadı."
						}
						onRetry={() => tripQuery.refetch()}
					/>
				) : ratingsQuery.isError ? (
					<ErrorState
						message={errorMessage(ratingsQuery.error)}
						onRetry={() => ratingsQuery.refetch()}
					/>
				) : trip.status !== "COMPLETED" ? (
					<Card>
						<Text style={styles.cardTitle}>Yorum yazılamıyor</Text>
						<Text style={styles.muted}>
							Yolculuk tamamlanınca yorum yazabilirsin.
						</Text>
					</Card>
				) : (
					<RatingForm trip={trip} existing={existing} />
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
	ratingCard: {
		gap: spacing.md,
		paddingVertical: spacing.xl
	},
	heroBadge: {
		width: 56,
		height: 56,
		borderRadius: 28,
		backgroundColor: colors.surfaceSubtle,
		alignItems: "center",
		justifyContent: "center",
		alignSelf: "center"
	},
	cardTitle: {
		fontSize: 22,
		fontWeight: "800",
		color: colors.text,
		textAlign: "center"
	},
	fareHint: {
		fontSize: 14,
		fontWeight: "600",
		color: colors.muted,
		textAlign: "center"
	},
	muted: {
		fontSize: typography.body,
		lineHeight: 21,
		color: colors.muted
	},
	pickerWrap: {
		alignItems: "center",
		gap: spacing.xs,
		paddingVertical: spacing.sm
	},
	comment: {
		minHeight: 92,
		textAlignVertical: "top"
	}
})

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
import { Ionicons } from "@expo/vector-icons"
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import type { Trip } from "@/types/trip"

function ScorePicker({
	score,
	onChange
}: {
	score: number
	onChange: (score: number) => void
}) {
	return (
		<View style={styles.scoreRow}>
			{[1, 2, 3, 4, 5].map((value) => (
				<Pressable
					key={value}
					accessibilityRole="button"
					accessibilityLabel={`${value} star${value === 1 ? "" : "s"}`}
					onPress={() => onChange(value)}
					style={({ pressed }) => [styles.scoreButton, pressed && styles.pressed]}
				>
					<Ionicons
						name={value <= score ? "star" : "star-outline"}
						size={32}
						color={value <= score ? colors.text : colors.subtle}
					/>
				</Pressable>
			))}
		</View>
	)
}

function RatingForm({ trip, existing }: { trip: Trip; existing: Rating | undefined }) {
	const createRating = useCreateRating()
	const updateRating = useUpdateRating()
	const deleteRating = useDeleteRating()
	const [score, setScore] = useState(existing?.score ?? 5)
	const [comment, setComment] = useState(existing?.comment ?? "")
	const [error, setError] = useState<string | null>(null)
	const [success, setSuccess] = useState<string | null>(null)

	const busy =
		createRating.isPending || updateRating.isPending || deleteRating.isPending

	function submit() {
		if (!trip.driverId) {
			setError("This trip has no assigned driver.")
			return
		}

		setError(null)
		setSuccess(null)

		if (existing) {
			updateRating.mutate(
				{ ratingId: existing.id, score, comment: comment.trim() || undefined },
				{
					onSuccess: () => setSuccess("Rating updated."),
					onError: (mutationError) => setError(errorMessage(mutationError))
				}
			)
			return
		}

		createRating.mutate(
			{
				tripId: trip.id,
				driverId: trip.driverId,
				score,
				comment: comment.trim() || undefined
			},
			{
				onSuccess: () => setSuccess("Rating submitted."),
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

			<Card>
				<Text style={styles.cardTitle}>Your rating</Text>
				<ScorePicker score={score} onChange={setScore} />
				<TextField
					label="Comment"
					placeholder="Share a note about the ride (optional)"
					value={comment}
					onChangeText={setComment}
					multiline
					numberOfLines={3}
					maxLength={1000}
					style={styles.comment}
				/>
				<Button
					title={existing ? "Update rating" : "Submit rating"}
					onPress={submit}
					loading={busy}
				/>
				{existing ? (
					<Button
						title="Delete rating"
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
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
				<View style={styles.titleBlock}>
					<Text style={styles.title}>Rate your trip</Text>
					<Text style={styles.subtitle}>Trip {tripId?.slice(0, 8)}</Text>
				</View>

				{tripQuery.isLoading || ratingsQuery.isLoading ? (
					<LoadingState message="Loading trip…" />
				) : tripQuery.isError || !trip ? (
					<ErrorState
						message={
							tripQuery.isError
								? errorMessage(tripQuery.error)
								: "Trip not found."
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
						<Text style={styles.cardTitle}>Rating unavailable</Text>
						<Text style={styles.muted}>
							You can rate the driver after the trip is completed.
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
		color: colors.muted
	},
	cardTitle: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	muted: {
		fontSize: typography.body,
		lineHeight: 21,
		color: colors.muted
	},
	scoreRow: {
		flexDirection: "row",
		justifyContent: "center",
		gap: spacing.sm
	},
	scoreButton: {
		padding: spacing.sm
	},
	pressed: {
		opacity: 0.5
	},
	comment: {
		minHeight: 96,
		textAlignVertical: "top"
	}
})

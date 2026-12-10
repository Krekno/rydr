import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { TextField } from "@/components/ui/TextField"
import { addVehicle, deleteVehicle, getVehicles } from "@/features/driver/api"
import { errorMessage } from "@/lib/errors"
import { router, useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { colors, spacing, typography } from "@/theme/tokens"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

const VEHICLES_KEY = ["driver", "vehicles"] as const

export default function VehiclesScreen() {
	const queryClient = useQueryClient()
	const vehiclesQuery = useQuery({
		queryKey: VEHICLES_KEY,
		queryFn: getVehicles
	})
	const refetchVehicles = vehiclesQuery.refetch

	const [make, setMake] = useState("")
	const [model, setModel] = useState("")
	const [year, setYear] = useState("")
	const [color, setColor] = useState("")
	const [licensePlate, setLicensePlate] = useState("")
	const [error, setError] = useState<string | null>(null)

	const add = useMutation({
		mutationFn: addVehicle,
		onSuccess: async () => {
			setMake("")
			setModel("")
			setYear("")
			setColor("")
			setLicensePlate("")
			await queryClient.invalidateQueries({ queryKey: VEHICLES_KEY })
		},
		onError: (mutationError) => setError(errorMessage(mutationError))
	})

	const remove = useMutation({
		mutationFn: deleteVehicle,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: VEHICLES_KEY })
		},
		onError: (mutationError) => setError(errorMessage(mutationError))
	})

	useFocusEffect(
		useCallback(() => {
			void refetchVehicles()
		}, [refetchVehicles])
	)

	function goBack() {
		if (router.canGoBack()) {
			router.back()
		} else {
			router.replace("/driver")
		}
	}

	function submit() {
		const parsedYear = Number(year)

		if (
			!make.trim() ||
			!model.trim() ||
			!color.trim() ||
			!licensePlate.trim() ||
			!Number.isInteger(parsedYear) ||
			parsedYear < 1980 ||
			parsedYear > new Date().getFullYear() + 1
		) {
			setError("Enter a valid make, model, year, color, and plate.")
			return
		}

		setError(null)
		add.mutate({
			make: make.trim(),
			model: model.trim(),
			year: parsedYear,
			color: color.trim(),
			licensePlate: licensePlate.trim().toUpperCase()
		})
	}

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<Button title="Back" variant="ghost" onPress={goBack} />
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
					<Text style={styles.title}>Vehicles</Text>
					<Text style={styles.subtitle}>Manage the cars linked to your driver account.</Text>

					{error ? <Text style={styles.error}>{error}</Text> : null}

					<Card>
						<Text style={styles.cardTitle}>Add vehicle</Text>
						<TextField placeholder="Make" value={make} onChangeText={setMake} />
						<TextField placeholder="Model" value={model} onChangeText={setModel} />
						<TextField
							placeholder="Year"
							value={year}
							onChangeText={setYear}
							keyboardType="number-pad"
						/>
						<TextField placeholder="Color" value={color} onChangeText={setColor} />
						<TextField
							placeholder="License plate"
							value={licensePlate}
							onChangeText={setLicensePlate}
							autoCapitalize="characters"
						/>
						<Button
							title="Add vehicle"
							onPress={submit}
							loading={add.isPending}
						/>
					</Card>

					{vehiclesQuery.isLoading ? (
						<LoadingState message="Loading vehicles…" />
					) : vehiclesQuery.isError ? (
						<ErrorState
							message={errorMessage(vehiclesQuery.error)}
							onRetry={() => vehiclesQuery.refetch()}
						/>
					) : vehiclesQuery.data?.length ? (
						vehiclesQuery.data.map((vehicle) => (
							<Card key={vehicle.id}>
								<View style={styles.row}>
									<Text style={styles.cardTitle}>
										{vehicle.make} {vehicle.model}
									</Text>
									<Text style={styles.value}>{vehicle.year}</Text>
								</View>
								<Text style={styles.muted}>
									{vehicle.color} · {vehicle.licensePlate}
								</Text>
								<Button
									title="Delete"
									variant="secondary"
									onPress={() => remove.mutate(vehicle.id)}
									loading={remove.isPending}
								/>
							</Card>
						))
					) : (
						<EmptyState
							icon="car-outline"
							title="No vehicles"
							message="Add a vehicle before going online."
						/>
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
		alignItems: "center"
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
	error: {
		color: colors.danger,
		fontSize: typography.body
	}
})

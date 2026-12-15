import { BackButton } from "@/components/ui/BackButton"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { Notice } from "@/components/ui/Notice"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { TextField } from "@/components/ui/TextField"
import { addVehicle, deleteVehicle, getVehicles } from "@/features/driver/api"
import { errorMessage } from "@/lib/errors"
import { colors, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { router, useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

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
				<BackButton onPress={goBack} />
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
				<View style={styles.titleBlock}>
					<Text style={styles.title}>Vehicles</Text>
					<Text style={styles.subtitle}>
						Manage the cars linked to your driver account.
					</Text>
				</View>

				{error ? <Notice message={error} /> : null}

				<Card>
					<Text style={styles.cardTitle}>Add vehicle</Text>
					<View style={styles.row}>
						<TextField
							containerStyle={styles.flex}
							label="Make"
							placeholder="Toyota"
							value={make}
							onChangeText={setMake}
						/>
						<TextField
							containerStyle={styles.flex}
							label="Model"
							placeholder="Corolla"
							value={model}
							onChangeText={setModel}
						/>
					</View>
					<View style={styles.row}>
						<TextField
							containerStyle={styles.flex}
							label="Year"
							placeholder="2022"
							value={year}
							onChangeText={setYear}
							keyboardType="number-pad"
							maxLength={4}
						/>
						<TextField
							containerStyle={styles.flex}
							label="Color"
							placeholder="White"
							value={color}
							onChangeText={setColor}
						/>
					</View>
					<TextField
						label="License plate"
						placeholder="34 ABC 123"
						value={licensePlate}
						onChangeText={setLicensePlate}
						autoCapitalize="characters"
					/>
					<Button
						title="Add vehicle"
						icon="add-outline"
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
							<View style={styles.vehicleHeader}>
								<View style={styles.iconCircle}>
									<Ionicons name="car-outline" size={18} color={colors.text} />
								</View>
								<View style={styles.vehicleText}>
									<Text style={styles.cardTitle}>
										{vehicle.make} {vehicle.model}
									</Text>
									<Text style={styles.muted}>
										{vehicle.year} · {vehicle.color}
									</Text>
								</View>
								<Text style={styles.plate}>{vehicle.licensePlate}</Text>
							</View>
							<Button
								title="Delete vehicle"
								variant="secondary"
								size="sm"
								loading={remove.isPending && remove.variables === vehicle.id}
								onPress={() => remove.mutate(vehicle.id)}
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
	cardTitle: {
		fontSize: typography.heading,
		fontWeight: "700",
		color: colors.text
	},
	row: {
		flexDirection: "row",
		gap: spacing.sm
	},
	flex: {
		flex: 1
	},
	vehicleHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: spacing.md
	},
	iconCircle: {
		width: 36,
		height: 36,
		borderRadius: 18,
		backgroundColor: colors.surfaceMuted,
		alignItems: "center",
		justifyContent: "center"
	},
	vehicleText: {
		flex: 1,
		gap: 2
	},
	muted: {
		fontSize: typography.label,
		color: colors.muted
	},
	plate: {
		fontSize: typography.label,
		fontWeight: "700",
		color: colors.text,
		letterSpacing: 0.5
	}
})

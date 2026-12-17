import { useSession } from "@/contexts/SessionContext"
import { BackButton } from "@/components/ui/BackButton"
import { Button } from "@/components/ui/Button"
import { Card } from "@/components/ui/Card"
import { KeyboardScreen } from "@/components/ui/KeyboardScreen"
import { Notice } from "@/components/ui/Notice"
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView"
import { TextField } from "@/components/ui/TextField"
import { addVehicle, deleteVehicle, getVehicles } from "@/features/driver/api"
import { errorMessage } from "@/lib/errors"
import { colors, radius, spacing, typography } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { router, useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

const VEHICLES_KEY = ["driver", "vehicles"] as const

export default function VehiclesScreen() {
	const queryClient = useQueryClient()
	const { refreshProfile } = useSession()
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
			await Promise.all([queryClient.invalidateQueries({ queryKey: VEHICLES_KEY }), refreshProfile()])
		},
		onError: (mutationError) => setError(errorMessage(mutationError))
	})

	const remove = useMutation({
		mutationFn: deleteVehicle,
		onSuccess: async () => {
			await Promise.all([queryClient.invalidateQueries({ queryKey: VEHICLES_KEY }), refreshProfile()])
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
			router.replace("/")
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
			setError("Geçerli marka, model, yıl, renk ve plaka gir.")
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
				<Text style={styles.headerTitle}>Araçlarım</Text>
				<View style={styles.headerSpacer} />
			</View>

			<KeyboardScreen contentContainerStyle={styles.container}>
				<Text style={styles.subtitle}>
					Sürücü hesabına bağlı araçları yönet.
				</Text>

				{error ? <Notice message={error} /> : null}

				{vehiclesQuery.isLoading ? (
					<LoadingState message="Araçlar yükleniyor…" />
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
									<Ionicons name="car-sport" size={20} color={colors.text} />
								</View>
								<View style={styles.vehicleText}>
									<Text style={styles.cardTitle}>
										{vehicle.make} {vehicle.model}
									</Text>
									<Text style={styles.muted}>
										{vehicle.year} · {vehicle.color}
									</Text>
								</View>
								<View style={styles.platePill}>
									<Text style={styles.plate}>{vehicle.licensePlate}</Text>
								</View>
							</View>
							<Button
								title="Aracı kaldır"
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
						title="Henüz araç yok"
						message="Çevrimiçi olmadan önce aracını ekle."
					/>
				)}

				<Card>
					<Text style={styles.cardTitle}>Yeni araç ekle</Text>
					<View style={styles.row}>
						<TextField
							containerStyle={styles.flex}
							label="Marka"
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
							label="Yıl"
							placeholder="2022"
							value={year}
							onChangeText={setYear}
							keyboardType="number-pad"
							maxLength={4}
						/>
						<TextField
							containerStyle={styles.flex}
							label="Renk"
							placeholder="Beyaz"
							value={color}
							onChangeText={setColor}
						/>
					</View>
					<TextField
						label="Plaka"
						placeholder="34 ABC 123"
						value={licensePlate}
						onChangeText={setLicensePlate}
						autoCapitalize="characters"
					/>
					<Button
						title="Araç ekle"
						icon="add"
						onPress={submit}
						loading={add.isPending}
					/>
				</Card>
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
	cardTitle: {
		fontSize: 18,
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
		width: 42,
		height: 42,
		borderRadius: radius.md,
		backgroundColor: colors.surfaceSubtle,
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
	platePill: {
		backgroundColor: colors.surfaceSubtle,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: radius.sm,
		borderWidth: 1,
		borderColor: colors.inputBorder
	},
	plate: {
		fontSize: 12,
		fontWeight: "800",
		color: colors.text,
		letterSpacing: 0.6
	}
})

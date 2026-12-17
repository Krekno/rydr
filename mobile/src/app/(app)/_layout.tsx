import { DEMO } from "@/lib/demo"
import { useSession } from "@/contexts/SessionContext"
import { Stack } from "expo-router"

export default function AppLayout() {
	const { isDriver } = useSession()
	return (
		<Stack screenOptions={{ headerShown: false }}>
			<Stack.Screen name="(tabs)" />
			<Stack.Protected guard={!isDriver}>
				<Stack.Screen name="booking" />
				<Stack.Screen name="payment/index" />
				<Stack.Screen name="payment/cards" />
			</Stack.Protected>
			{/* The live ratings endpoint requires a numeric score. */}
			<Stack.Protected guard={DEMO && !isDriver}>
				<Stack.Screen name="rating/[tripId]" />
			</Stack.Protected>
			<Stack.Protected guard={isDriver}>
				<Stack.Screen name="driver/vehicles" />
				<Stack.Screen name="driver/history" />
			</Stack.Protected>
			<Stack.Screen name="trip/[id]" />
		</Stack>
	)
}

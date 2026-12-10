import { Stack } from "expo-router"

export default function AppLayout() {
	return (
		<Stack screenOptions={{ headerShown: false }}>
			<Stack.Screen name="(tabs)" />
			<Stack.Screen name="booking" />
			<Stack.Screen name="driver/vehicles" />
			<Stack.Screen name="driver/history" />
			<Stack.Screen name="payment/index" />
			<Stack.Screen name="payment/cards" />
			<Stack.Screen name="rating/[tripId]" />
			<Stack.Screen name="trip/[id]" />
		</Stack>
	)
}

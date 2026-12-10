import { useSession } from "@/contexts/SessionContext"
import { Ionicons } from "@expo/vector-icons"
import { Tabs } from "expo-router"

export default function AppLayout() {
	const { isDriver } = useSession()

	return (
		<Tabs
			screenOptions={{
				headerShown: false,
				tabBarActiveTintColor: "#000",
				tabBarInactiveTintColor: "#999"
			}}
		>
			<Tabs.Screen
				name="index"
				options={{
					title: "Ride",
					tabBarIcon: ({ color }) => (
						<Ionicons name="car-outline" size={24} color={String(color)} />
					)
				}}
			/>
			<Tabs.Screen
				name="trips"
				options={{
					title: "Trips",
					tabBarIcon: ({ color }) => (
						<Ionicons name="time-outline" size={24} color={String(color)} />
					)
				}}
			/>
			<Tabs.Screen
				name="driver"
				options={{
					title: "Drive",
					href: isDriver ? "/driver" : null,
					tabBarIcon: ({ color }) => (
						<Ionicons name="navigate-outline" size={24} color={String(color)} />
					)
				}}
			/>
			<Tabs.Screen
				name="profile"
				options={{
					title: "Profile",
					tabBarIcon: ({ color }) => (
						<Ionicons name="person-outline" size={24} color={String(color)} />
					)
				}}
			/>
		</Tabs>
	)
}

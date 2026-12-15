import { useSession } from "@/contexts/SessionContext"
import { colors } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { Tabs } from "expo-router"

export default function AppLayout() {
	const { isDriver } = useSession()

	return (
		<Tabs
			screenOptions={{
				headerShown: false,
				tabBarActiveTintColor: colors.text,
				tabBarInactiveTintColor: colors.subtle,
				tabBarStyle: {
					backgroundColor: colors.surface,
					borderTopColor: colors.border
				},
				tabBarLabelStyle: {
					fontSize: 11,
					fontWeight: "600"
				}
			}}
		>
			<Tabs.Screen
				name="index"
				options={{
					title: "Ride",
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "car" : "car-outline"}
							size={23}
							color={String(color)}
						/>
					)
				}}
			/>
			<Tabs.Screen
				name="trips"
				options={{
					title: "Trips",
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "time" : "time-outline"}
							size={23}
							color={String(color)}
						/>
					)
				}}
			/>
			<Tabs.Screen
				name="driver"
				options={{
					title: "Drive",
					href: isDriver ? "/driver" : null,
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "navigate" : "navigate-outline"}
							size={23}
							color={String(color)}
						/>
					)
				}}
			/>
			<Tabs.Screen
				name="profile"
				options={{
					title: "Profile",
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "person" : "person-outline"}
							size={23}
							color={String(color)}
						/>
					)
				}}
			/>
		</Tabs>
	)
}

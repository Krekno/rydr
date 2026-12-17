import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useSession } from "@/contexts/SessionContext"
import { colors } from "@/theme/tokens"
import { Ionicons } from "@expo/vector-icons"
import { Tabs } from "expo-router"

export default function AppLayout() {
	const bottom = Math.max(8, useSafeAreaInsets().bottom)
	const { isDriver } = useSession()

	return (
		<Tabs
			screenOptions={{
				headerShown: false,
				tabBarActiveTintColor: colors.primary,
				tabBarInactiveTintColor: colors.subtle,
				tabBarStyle: {
					backgroundColor: colors.surface,
					borderTopColor: colors.border,
					height: 54 + bottom,
					paddingTop: 6,
					paddingBottom: bottom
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
					title: isDriver ? "Sürücü paneli" : "Ana sayfa",
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "home" : "home-outline"}
							size={22}
							color={String(color)}
						/>
					)
				}}
			/>
			<Tabs.Screen
				name="trips"
				options={{
					title: isDriver ? "Kazançlar" : "Yolculuklar",
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "receipt" : "receipt-outline"}
							size={22}
							color={String(color)}
						/>
					)
				}}
			/>
			<Tabs.Screen
				name="profile"
				options={{
					title: "Hesabım",
					tabBarIcon: ({ color, focused }) => (
						<Ionicons
							name={focused ? "person" : "person-outline"}
							size={22}
							color={String(color)}
						/>
					)
				}}
			/>
		</Tabs>
	)
}

import { SessionProvider, useSession } from "@/contexts/SessionContext"
import { RealtimeProvider } from "@/features/realtime/RealtimeProvider"
import { queryClient } from "@/lib/queryClient"
import { colors } from "@/theme/tokens"
import { QueryClientProvider } from "@tanstack/react-query"
import { Stack } from "expo-router"
import { ActivityIndicator, View } from "react-native"

function RootNavigator() {
	const { isAuthenticated, isLoading } = useSession()

	if (isLoading) {
		return (
			<View
				style={{
					flex: 1,
					alignItems: "center",
					justifyContent: "center",
					backgroundColor: colors.background
				}}
			>
				<ActivityIndicator color={colors.text} />
			</View>
		)
	}

	return (
		<Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
			<Stack.Protected guard={!isAuthenticated}>
				<Stack.Screen name="(auth)" />
			</Stack.Protected>

			<Stack.Protected guard={isAuthenticated}>
				<Stack.Screen name="(app)" />
			</Stack.Protected>
		</Stack>
	)
}

export default function RootLayout() {
	return (
		<SessionProvider>
			<QueryClientProvider client={queryClient}>
				<RealtimeProvider>
					<RootNavigator />
				</RealtimeProvider>
			</QueryClientProvider>
		</SessionProvider>
	)
}

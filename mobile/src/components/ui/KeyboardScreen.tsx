import type { ReactNode } from "react"
import {
	KeyboardAvoidingView,
	Platform,
	ScrollView,
	StyleSheet,
	type ScrollViewProps
} from "react-native"

interface KeyboardScreenProps extends ScrollViewProps {
	children: ReactNode
	keyboardVerticalOffset?: number
}

export function KeyboardScreen({
	children,
	keyboardVerticalOffset = 0,
	...scrollProps
}: KeyboardScreenProps) {
	return (
		<KeyboardAvoidingView
			style={styles.flex}
			behavior={Platform.OS === "ios" ? undefined : "height"}
			keyboardVerticalOffset={keyboardVerticalOffset}
		>
			<ScrollView
				keyboardShouldPersistTaps="handled"
				keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
				automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
				showsVerticalScrollIndicator={false}
				{...scrollProps}
			>
				{children}
			</ScrollView>
		</KeyboardAvoidingView>
	)
}

const styles = StyleSheet.create({
	flex: {
		flex: 1
	}
})

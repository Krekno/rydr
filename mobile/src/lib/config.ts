import Constants from "expo-constants"
import { Platform } from "react-native"

const isWebServer = Platform.OS === "web" && typeof window === "undefined"

function developmentApiUrl(): string | null {
	if (Platform.OS === "web" && typeof window !== "undefined") {
		return `http://${window.location.hostname}:8080`
	}

	const hostUri = Constants.expoConfig?.hostUri
	if (!hostUri) {
		return null
	}

	const host = hostUri.split(":")[0]
	return host ? `http://${host}:8080` : null
}

function trimTrailingSlash(value: string): string {
	return value.replace(/\/+$/, "")
}

const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim()
const resolvedApiUrl = configuredApiUrl || (__DEV__ ? developmentApiUrl() : null)

// During web server rendering there is no window and API calls never run.
// Keep the module loadable and resolve the real URL in the browser.
export const API_URL =
	resolvedApiUrl !== null
		? trimTrailingSlash(resolvedApiUrl)
		: isWebServer
			? "http://localhost:8080"
			: ""

export const IS_API_CONFIGURED = resolvedApiUrl !== null

export const API_CONFIGURATION_ERROR =
	"API URL is not configured. Set EXPO_PUBLIC_API_URL in the build environment."

const configuredWsUrl = process.env.EXPO_PUBLIC_WS_URL?.trim()
export const WS_URL =
	trimTrailingSlash(configuredWsUrl || API_URL.replace(/^http/, "ws")) + "/ws"

const configuredMapStyleUrl = process.env.EXPO_PUBLIC_MAP_STYLE_URL?.trim()
export const MAP_STYLE_URL =
	configuredMapStyleUrl || "https://tiles.openfreemap.org/styles/positron"

import { act, renderHook } from "@testing-library/react-native"
import * as Location from "expo-location"
import { useCurrentLocation } from "@/features/location/useCurrentLocation"
import { origin } from "../demo"

jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }))
jest.mock("@/lib/demo", () => ({ ...jest.requireActual("@/lib/demo"), DEMO: true }))
jest.mock("expo-location", () => ({
	Accuracy: { High: 4 },
	requestForegroundPermissionsAsync: jest.fn(),
	getCurrentPositionAsync: jest.fn()
}))

test("uses the phone coordinates when available", async () => {
	jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted: true } as Location.LocationPermissionResponse)
	const coords = { latitude: 41.6822, longitude: 26.558, accuracy: 6 }
	jest.mocked(Location.getCurrentPositionAsync).mockResolvedValue({ coords } as Location.LocationObject)
	const { result } = await renderHook(() => useCurrentLocation())
	await act(async () => { await result.current.requestLocation() })
	expect(result.current.location).toMatchObject(coords)
})

test("falls back to Edirne when permission is denied", async () => {
	jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValue({ granted: false } as Location.LocationPermissionResponse)
	const { result } = await renderHook(() => useCurrentLocation())
	await act(async () => { await result.current.requestLocation() })
	expect(result.current.location).toMatchObject({ latitude: origin.latitude, longitude: origin.longitude })
	expect(result.current.status).toBe("denied")
})

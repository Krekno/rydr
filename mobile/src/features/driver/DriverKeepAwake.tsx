import { useKeepAwake } from "expo-keep-awake"

export const DRIVER_KEEP_AWAKE_TAG = "rydr-driver-online"

export function DriverKeepAwake() {
	useKeepAwake(DRIVER_KEEP_AWAKE_TAG, { suppressDeactivateWarnings: true })
	return null
}

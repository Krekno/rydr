export type LocationStatus = "idle" | "loading" | "ready" | "denied" | "error"

export interface CurrentLocation {
	latitude: number
	longitude: number
	accuracy: number | null
}

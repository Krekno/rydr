import type { StyleProp, ViewStyle } from "react-native"

export interface MapPoint {
	latitude: number
	longitude: number
}

export interface RydrMapProps {
	pickup?: MapPoint | null
	destination?: MapPoint | null
	driver?: MapPoint | null
	routeCoordinates?: [number, number][] | null
	interactive?: boolean
	onMapPress?: (point: MapPoint) => void
	style?: StyleProp<ViewStyle>
}

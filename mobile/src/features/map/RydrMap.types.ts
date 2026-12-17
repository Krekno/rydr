import type { StyleProp, ViewStyle } from "react-native"

export interface MapPoint {
	latitude: number
	longitude: number
}

export interface MapPadding {
	top: number
	right: number
	bottom: number
	left: number
}

export type MapOrnamentPosition =
	| { top: number; left: number }
	| { top: number; right: number }
	| { bottom: number; right: number }
	| { bottom: number; left: number }

export interface RydrMapProps {
	pickup?: MapPoint | null
	destination?: MapPoint | null
	driver?: MapPoint | null
	routeCoordinates?: [number, number][] | null
	interactive?: boolean
	onMapPress?: (point: MapPoint) => void
	fitPadding?: MapPadding
	attributionPosition?: MapOrnamentPosition
	style?: StyleProp<ViewStyle>
}

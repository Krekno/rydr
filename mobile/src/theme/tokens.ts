export const colors = {
	background: "#FFFFFF",
	surface: "#FFFFFF",
	surfaceMuted: "#F2F7FF",
	surfaceSubtle: "#EAF2FF",
	mapCanvas: "#EAECEF",
	mapRoad: "#FFFFFF",
	mapBlock: "#E1E4E8",
	text: "#0B2450",
	textSecondary: "#28456D",
	muted: "#465E80",
	subtle: "#607491",
	border: "#D8E5F7",
	inputBorder: "#C8DAF4",
	inputBackground: "#EAF2FF",
	primary: "#D71938",
	primaryText: "#FFFFFF",
	accentBlue: "#105BCD",
	accentBlueSoft: "#EEF3FE",
	success: "#1256B5",
	successSoft: "#E4F0FF",
	warning: "#B51B35",
	warningSoft: "#FFEEF1",
	danger: "#E11900",
	dangerSoft: "#FDECEB",
	darkCard: "#0A3279",
	darkCardMuted: "#134997"
} as const

export const spacing = {
	xs: 4,
	sm: 8,
	md: 12,
	lg: 16,
	xl: 20,
	xxl: 24,
	xxxl: 32
} as const

export const radius = {
	sm: 8,
	md: 12,
	lg: 16,
	xl: 24,
	pill: 999
} as const

export const typography = {
	hero: 34,
	title: 28,
	heading: 20,
	subheading: 17,
	body: 15,
	label: 13,
	caption: 12
} as const

export const shadows = {
	floating: {
		shadowColor: "#000000",
		shadowOffset: { width: 0, height: 6 },
		shadowOpacity: 0.12,
		shadowRadius: 16,
		elevation: 8
	},
	sheet: {
		shadowColor: "#000000",
		shadowOffset: { width: 0, height: -4 },
		shadowOpacity: 0.1,
		shadowRadius: 20,
		elevation: 14
	},
	subtle: {
		shadowColor: "#000000",
		shadowOffset: { width: 0, height: 2 },
		shadowOpacity: 0.06,
		shadowRadius: 8,
		elevation: 3
	}
} as const

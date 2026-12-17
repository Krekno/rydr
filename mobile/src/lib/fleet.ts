export const categories = [
	{ name: "rydrX", seats: 4, factor: 1, icon: "car-sport" },
	{ name: "Konfor", seats: 4, factor: 1.35, icon: "car" },
	{ name: "Scooter", seats: 1, factor: 0.55, icon: "bicycle" },
	{ name: "XL", seats: 6, factor: 1.65, icon: "bus" },
	{ name: "Elektrikli", seats: 4, factor: 1.15, icon: "flash" },
	{ name: "Premium", seats: 4, factor: 2, icon: "diamond" }
] as const

function driver(id: string, name: string, category: number, make: string, model: string,
	color: string, plate: string, x: number, y: number) {
	const [firstName, lastName] = name.split(" ")
	return {
		id, firstName, lastName, category, x: x / 10000, y: y / 10000,
		vehicle: { id, make, model, color, licensePlate: "22 " + plate, year: 2024 }
	}
}

export const fleet = [
	driver("efe", "Efe Kaya", 0, "Renault", "Megane", "Siyah", "RDR 08", 14, 18),
	driver("eda", "Eda Aydın", 0, "Fiat", "Egea", "Beyaz", "EDA 22", -19, -25),
	driver("alp", "Alp Yıldız", 0, "Toyota", "Corolla", "Gri", "ALP 11", 30, -41),
	driver("selin", "Selin Aras", 1, "Skoda", "Superb", "Gri", "SLN 54", 23, -12),
	driver("emre", "Emre Şen", 1, "Volkswagen", "Passat", "Lacivert", "EMR 64", -35, 31),
	driver("ada", "Ada Deniz", 2, "Honda", "PCX", "Kırmızı", "ADA 07", -12, 21),
	driver("can", "Can Güner", 2, "Yamaha", "NMAX", "Mavi", "CAN 91", 6, -36),
	driver("ali", "Ali Akın", 3, "Mercedes", "Vito", "Siyah", "AKN 63", 37, 37),
	driver("asya", "Asya Er", 3, "Ford", "Tourneo", "Gri", "ASY 15", -37, -42),
	driver("mert", "Mert Öz", 4, "Tesla", "Model Y", "Beyaz", "MRT 52", 1, 47),
	driver("ece", "Ece Tan", 4, "Togg", "T10X", "Mavi", "ECE 16", -31, 1),
	driver("bora", "Bora Ay", 5, "BMW", "520i", "Siyah", "BRY 12", 42, 7),
	driver("naz", "Naz Işık", 5, "Audi", "A6", "Beyaz", "NAZ 23", -9, -54)
]

export function driverFor(id?: string | null) {
	return fleet.find(d => d.id === id)
}

export function demoFare(base: number, category: number) {
	return Math.round(base * categories[category].factor)
}

export function arrivalSeconds(id?: string | null) {
	const d = driverFor(id)
	return d ? Math.max(8, Math.round(Math.hypot(d.x, d.y) * 3200)) : 8
}

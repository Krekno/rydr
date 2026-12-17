import { DriverCard } from "@/features/driver/DriverCard"
import type { DriverProfile } from "@/types/driver"
import { render } from "@testing-library/react-native"

const driver: DriverProfile = {
	id: "driver-profile-1",
	userId: "driver-user-1",
	firstName: "Ada",
	lastName: "Driver",
	email: "ada@rydr.test",
	countryCode: "+90",
	phoneNumber: "5551112233",
	status: "AVAILABLE",
	ratingAverage: 4.9,
	ratingCount: 12,
	isVerified: true,
	createdAt: "2026-01-01T00:00:00Z",
	vehicles: [
		{
			id: "vehicle-1",
			make: "Toyota",
			model: "Corolla",
			year: 2024,
			color: "White",
			licensePlate: "34ABC123"
		}
	]
}

describe("DriverCard", () => {
	test("shows the assigned driver, vehicle, and phone", async () => {
		const { getByText, queryByText } = await render(<DriverCard driver={driver} />)

		getByText("Ada Driver")
		expect(queryByText(/4\.9|puan|★/)).toBeNull()
		getByText("Toyota Corolla")
		getByText("White · 34ABC123")
		getByText("+90 5551112233")
	})

	test("does not show a rating placeholder", async () => {
		const { queryByText } = await render(
			<DriverCard driver={{ ...driver, ratingAverage: 5, ratingCount: 0 }} />
		)

		expect(queryByText("Yeni sürücü")).toBeNull()
	})
})

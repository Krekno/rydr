import { DriverKeepAwake } from "@/features/driver/DriverKeepAwake"
import { useKeepAwake } from "expo-keep-awake"
import { render } from "@testing-library/react-native"

jest.mock("expo-keep-awake", () => ({
	useKeepAwake: jest.fn()
}))

const useKeepAwakeMock = useKeepAwake as jest.Mock

describe("DriverKeepAwake", () => {
	test("keeps the screen awake with the driver tag", async () => {
		await render(<DriverKeepAwake />)

		expect(useKeepAwakeMock).toHaveBeenCalledWith("rydr-driver-online", {
			suppressDeactivateWarnings: true
		})
	})
})

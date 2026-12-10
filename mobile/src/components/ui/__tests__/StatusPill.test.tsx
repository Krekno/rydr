import { StatusPill } from "@/components/ui/StatusPill"
import { render } from "@testing-library/react-native"

describe("StatusPill", () => {
	test("humanizes trip statuses", async () => {
		const { getByText } = await render(<StatusPill status="NO_DRIVER_AVAILABLE" />)

		getByText("NO DRIVER AVAILABLE")
	})
})

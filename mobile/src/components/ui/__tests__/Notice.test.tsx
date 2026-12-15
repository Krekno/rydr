import { Notice } from "@/components/ui/Notice"
import { render } from "@testing-library/react-native"

describe("Notice", () => {
	test("renders its message", async () => {
		const { getByText } = await render(<Notice message="Something happened." />)

		getByText("Something happened.")
	})
})

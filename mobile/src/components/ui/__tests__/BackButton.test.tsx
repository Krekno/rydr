import { BackButton } from "@/components/ui/BackButton"
import { fireEvent, render } from "@testing-library/react-native"

describe("BackButton", () => {
	test("handles presses", async () => {
		const onPress = jest.fn()
		const { getByLabelText } = await render(<BackButton onPress={onPress} />)

		fireEvent.press(getByLabelText("Geri dön"))

		expect(onPress).toHaveBeenCalledTimes(1)
	})
})

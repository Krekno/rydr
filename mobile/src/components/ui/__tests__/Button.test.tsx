import { Button } from "@/components/ui/Button"
import { fireEvent, render } from "@testing-library/react-native"

describe("Button", () => {
	test("renders its title and handles presses", async () => {
		const onPress = jest.fn()
		const { getByText } = await render(<Button title="Save" onPress={onPress} />)

		fireEvent.press(getByText("Save"))

		expect(onPress).toHaveBeenCalledTimes(1)
	})

	test("does not fire while disabled", async () => {
		const onPress = jest.fn()
		const { getByText } = await render(
			<Button title="Save" onPress={onPress} disabled />
		)

		fireEvent.press(getByText("Save"))

		expect(onPress).not.toHaveBeenCalled()
	})
})

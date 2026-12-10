import { AppError, errorMessage, toAppError } from "@/lib/errors"

function axiosError(status: number | undefined, data: unknown): unknown {
	return {
		isAxiosError: true,
		response:
			status === undefined
				? undefined
				: {
						status,
						data
					}
	}
}

describe("toAppError", () => {
	test("extracts ProblemDetail messages and field errors", () => {
		const error = toAppError(
			axiosError(400, {
				detail: "Validation failed",
				errors: {
					phoneNumber: "Phone number must contain 7–15 digits.",
					countryCode: "Country code must look like +90."
				}
			})
		)

		expect(error).toBeInstanceOf(AppError)
		expect(error.status).toBe(400)
		expect(error.message).toBe("Validation failed")
		expect(error.fieldErrors).toEqual({
			phoneNumber: "Phone number must contain 7–15 digits.",
			countryCode: "Country code must look like +90."
		})
	})

	test("uses a network message when there is no response", () => {
		const error = toAppError(axiosError(undefined, undefined))

		expect(error.status).toBe(0)
		expect(error.message).toContain("Cannot reach the server")
	})

	test("keeps existing AppError instances", () => {
		const original = new AppError("Already mapped", 409)
		expect(toAppError(original)).toBe(original)
	})
})

describe("errorMessage", () => {
	test("renders field errors before the general detail", () => {
		const message = errorMessage(
			axiosError(400, {
				detail: "Validation failed",
				errors: { phoneNumber: "Invalid phone" }
			})
		)

		expect(message).toBe("phoneNumber: Invalid phone")
	})

	test("falls back to the detail when there are no field errors", () => {
		expect(errorMessage(axiosError(409, { detail: "Email already exists" }))).toBe(
			"Email already exists"
		)
	})
})

import {
	isValidCountryCode,
	isValidEmail,
	isValidPassword,
	isValidPhoneNumber
} from "@/lib/validation"

describe("validation", () => {
	test("accepts normal email addresses", () => {
		expect(isValidEmail("rider@rydr.test")).toBe(true)
		expect(isValidEmail(" rider@rydr.test ")).toBe(true)
	})

	test("rejects malformed emails", () => {
		expect(isValidEmail("rider")).toBe(false)
		expect(isValidEmail("rider@")).toBe(false)
		expect(isValidEmail("@rydr.test")).toBe(false)
	})

	test("requires an international country code", () => {
		expect(isValidCountryCode("+90")).toBe(true)
		expect(isValidCountryCode("+1")).toBe(true)
		expect(isValidCountryCode("+1234")).toBe(true)
		expect(isValidCountryCode("90")).toBe(false)
		expect(isValidCountryCode("+090")).toBe(false)
		expect(isValidCountryCode("+")).toBe(false)
	})

	test("accepts 7 to 15 digits with separators", () => {
		expect(isValidPhoneNumber("5551112")).toBe(true)
		expect(isValidPhoneNumber("+90 555 111 22 33")).toBe(true)
		expect(isValidPhoneNumber("(212) 555-0100")).toBe(true)
		expect(isValidPhoneNumber("123456789012345")).toBe(true)
	})

	test("rejects phones outside the digit bounds", () => {
		expect(isValidPhoneNumber("123456")).toBe(false)
		expect(isValidPhoneNumber("1234567890123456")).toBe(false)
		expect(isValidPhoneNumber("not a phone")).toBe(false)
	})

	test("enforces the password length range", () => {
		expect(isValidPassword("password")).toBe(true)
		expect(isValidPassword("1234567")).toBe(false)
		expect(isValidPassword("a".repeat(73))).toBe(false)
	})
})

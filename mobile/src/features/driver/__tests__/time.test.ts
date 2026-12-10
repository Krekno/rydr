import { remainingSeconds } from "@/features/driver/time"

describe("remainingSeconds", () => {
	const expiry = "2026-12-10T20:00:20.000Z"

	test("returns the rounded remaining time", () => {
		expect(remainingSeconds(expiry, Date.parse("2026-12-10T20:00:10.000Z"))).toBe(10)
		expect(remainingSeconds(expiry, Date.parse("2026-12-10T20:00:19.100Z"))).toBe(1)
	})

	test("never returns a negative value", () => {
		expect(remainingSeconds(expiry, Date.parse("2026-12-10T20:00:21.000Z"))).toBe(0)
	})

	test("handles invalid timestamps", () => {
		expect(remainingSeconds("not-a-date", Date.now())).toBe(0)
	})
})

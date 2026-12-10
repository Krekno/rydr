import { refreshTokens } from "@/services/authApi"
import { tokenStorage } from "@/services/tokenStorage"

jest.mock("axios", () => {
	const post = jest.fn()

	return {
		create: jest.fn(() => ({ post })),
		isAxiosError: (error: unknown) =>
			Boolean((error as { isAxiosError?: boolean } | null)?.isAxiosError),
		__post: post
	}
})

jest.mock("@/lib/config", () => ({
	API_URL: "http://gateway.test",
	IS_API_CONFIGURED: true,
	API_CONFIGURATION_ERROR: "API URL is not configured."
}))

jest.mock("@/services/tokenStorage", () => ({
	tokenStorage: {
		getRefreshToken: jest.fn(),
		setAccessToken: jest.fn(),
		setRefreshToken: jest.fn()
	}
}))

const axiosMock = jest.requireMock("axios") as { __post: jest.Mock }
const getRefreshToken = tokenStorage.getRefreshToken as jest.Mock
const setAccessToken = tokenStorage.setAccessToken as jest.Mock
const setRefreshToken = tokenStorage.setRefreshToken as jest.Mock

describe("refreshTokens", () => {
	beforeEach(() => {
		axiosMock.__post.mockReset()
		getRefreshToken.mockReset()
		setAccessToken.mockReset()
		setRefreshToken.mockReset()
	})

	test("shares one request between concurrent callers", async () => {
		getRefreshToken.mockResolvedValue("refresh-1")
		axiosMock.__post.mockResolvedValue({
			data: { accessToken: "access-2", refreshToken: "refresh-2" }
		})

		const first = refreshTokens()
		const second = refreshTokens()
		const [a, b] = await Promise.all([first, second])

		expect(axiosMock.__post).toHaveBeenCalledTimes(1)
		expect(a).toBe(b)
		expect(a.accessToken).toBe("access-2")
		expect(setAccessToken).toHaveBeenCalledWith("access-2")
		expect(setRefreshToken).toHaveBeenCalledWith("refresh-2")
	})

	test("fails without a stored refresh token", async () => {
		getRefreshToken.mockResolvedValue(null)

		await expect(refreshTokens()).rejects.toMatchObject({
			status: 401
		})
		expect(axiosMock.__post).not.toHaveBeenCalled()
	})

	test("maps an invalid refresh token to a 401 app error", async () => {
		getRefreshToken.mockResolvedValue("expired")
		axiosMock.__post.mockRejectedValue({
			isAxiosError: true,
			response: { status: 401 }
		})

		await expect(refreshTokens()).rejects.toMatchObject({
			status: 401,
			message: "Your session has expired. Please sign in again."
		})
	})
})

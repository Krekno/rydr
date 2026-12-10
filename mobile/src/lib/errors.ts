import { isAxiosError } from "axios"

export class AppError extends Error {
	readonly status: number
	readonly detail: string
	readonly fieldErrors: Record<string, string>

	constructor(
		message: string,
		status = 0,
		fieldErrors: Record<string, string> = {}
	) {
		super(message)
		this.name = "AppError"
		this.status = status
		this.detail = message
		this.fieldErrors = fieldErrors
	}
}

type ProblemDetail = {
	detail?: string
	title?: string
	status?: number
	errors?: Record<string, string>
}

function fieldErrorsFrom(data: unknown): Record<string, string> {
	if (!data || typeof data !== "object" || !("errors" in data)) {
		return {}
	}

	const errors = (data as ProblemDetail).errors
	if (!errors || typeof errors !== "object") {
		return {}
	}

	return Object.fromEntries(
		Object.entries(errors).filter(
			(entry): entry is [string, string] => typeof entry[1] === "string"
		)
	)
}

export function errorMessage(error: unknown): string {
	const appError = toAppError(error)
	const fieldMessages = Object.entries(appError.fieldErrors)

	if (fieldMessages.length > 0) {
		return fieldMessages.map(([field, message]) => `${field}: ${message}`).join("\n")
	}

	return appError.message
}

export function toAppError(error: unknown): AppError {
	if (error instanceof AppError) {
		return error
	}

	if (isAxiosError(error)) {
		const status = error.response?.status ?? 0
		const data = error.response?.data as ProblemDetail | string | undefined

		if (!error.response) {
			return new AppError(
				"Cannot reach the server. Check your connection and try again.",
				0
			)
		}

		const detail =
			typeof data === "string"
				? data
				: data?.detail || data?.title || "The request could not be completed."

		return new AppError(detail, status, fieldErrorsFrom(data))
	}

	if (error instanceof Error) {
		return new AppError(error.message)
	}

	return new AppError("Something went wrong.")
}

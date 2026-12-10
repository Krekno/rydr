const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const COUNTRY_CODE_PATTERN = /^\+[1-9][0-9]{0,3}$/

export function isValidEmail(value: string): boolean {
	return EMAIL_PATTERN.test(value.trim())
}

export function isValidCountryCode(value: string): boolean {
	return COUNTRY_CODE_PATTERN.test(value.trim())
}

export function isValidPhoneNumber(value: string): boolean {
	const digits = value.replace(/\D/g, "")
	return digits.length >= 7 && digits.length <= 15
}

export function isValidPassword(value: string): boolean {
	return value.length >= 8 && value.length <= 72
}

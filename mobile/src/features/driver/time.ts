export function remainingSeconds(expiresAt: string, nowMs: number): number {
	const expiry = new Date(expiresAt).getTime()

	if (!Number.isFinite(expiry)) {
		return 0
	}

	return Math.max(0, Math.ceil((expiry - nowMs) / 1000))
}

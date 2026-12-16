const ACCESS_TOKEN_KEY = "rydr_admin_access_token"
const REFRESH_TOKEN_KEY = "rydr_admin_refresh_token"

function browserStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null
  }

  return window.localStorage
}

export function getAccessToken(): string | null {
  return browserStorage()?.getItem(ACCESS_TOKEN_KEY) ?? null
}

export function getRefreshToken(): string | null {
  return browserStorage()?.getItem(REFRESH_TOKEN_KEY) ?? null
}

export function setTokens(accessToken: string, refreshToken: string): void {
  const storage = browserStorage()
  if (!storage) {
    return
  }

  storage.setItem(ACCESS_TOKEN_KEY, accessToken)
  storage.setItem(REFRESH_TOKEN_KEY, refreshToken)
}

export function clearTokens(): void {
  const storage = browserStorage()
  if (!storage) {
    return
  }

  storage.removeItem(ACCESS_TOKEN_KEY)
  storage.removeItem(REFRESH_TOKEN_KEY)
}

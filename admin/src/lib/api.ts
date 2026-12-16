import type { AuthResponse } from "./types"
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens
} from "./tokenStorage"

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:8080"
).replace(/\/+$/, "")

export const SESSION_EXPIRED_EVENT = "rydr-admin-session-expired"

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

interface RequestOptions extends RequestInit {
  auth?: boolean
}

let refreshPromise: Promise<string | null> | null = null

function expireSession(): void {
  clearTokens()

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  }
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const text = await response.text()
    if (!text) {
      return `Request failed (${response.status})`
    }

    const data = JSON.parse(text) as {
      detail?: string
      message?: string
      title?: string
      fieldErrors?: Record<string, string>
    }

    if (data.fieldErrors && Object.keys(data.fieldErrors).length > 0) {
      return Object.values(data.fieldErrors).join(" · ")
    }

    return (
      data.detail ||
      data.message ||
      data.title ||
      `Request failed (${response.status})`
    )
  } catch {
    return `Request failed (${response.status})`
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise
  }

  refreshPromise = (async () => {
    const refreshToken = getRefreshToken()
    if (!refreshToken) {
      return null
    }

    try {
      const response = await fetch(`${API_URL}/api/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({ refreshToken })
      })

      if (!response.ok) {
        return null
      }

      const tokens = (await response.json()) as AuthResponse
      setTokens(tokens.accessToken, tokens.refreshToken)
      return tokens.accessToken
    } catch {
      return null
    }
  })().finally(() => {
    refreshPromise = null
  })

  return refreshPromise
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
  allowRetry = true
): Promise<T> {
  const { auth = true, headers, ...init } = options
  const token = auth ? getAccessToken() : null
  const requestHeaders = new Headers(headers)

  requestHeaders.set("Accept", "application/json")
  if (init.body && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json")
  }
  if (token) {
    requestHeaders.set("Authorization", `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: requestHeaders
    })
  } catch {
    throw new ApiError(
      "Unable to reach the rydr gateway. Check that the backend is running.",
      0
    )
  }

  if (response.status === 401 && auth && allowRetry) {
    const refreshed = await refreshAccessToken()
    if (refreshed) {
      return request<T>(path, options, false)
    }

    expireSession()
    throw new ApiError("Your session has expired. Please sign in again.", 401)
  }

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status)
  }

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path)
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body)
  })
}

export function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method: "PATCH",
    body: body === undefined ? undefined : JSON.stringify(body)
  })
}

export function publicPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    auth: false,
    body: JSON.stringify(body)
  })
}

export async function loginRequest(
  email: string,
  password: string
): Promise<AuthResponse> {
  return publicPost<AuthResponse>("/api/auth/login", { email, password })
}

export function logoutRequest(): Promise<void> {
  return request<void>("/api/auth/logout", { method: "POST" })
}

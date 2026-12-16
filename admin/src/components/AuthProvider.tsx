"use client"

import {
  apiGet,
  loginRequest,
  logoutRequest,
  SESSION_EXPIRED_EVENT
} from "@/lib/api"
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens
} from "@/lib/tokenStorage"
import type { User } from "@/lib/types"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from "react"

interface AuthContextValue {
  user: User | null
  isLoading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function isAdmin(user: User): boolean {
  return user.role === "ROLE_ADMIN"
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function restoreSession() {
      if (!getAccessToken() && !getRefreshToken()) {
        if (active) {
          setIsLoading(false)
        }
        return
      }

      try {
        const currentUser = await apiGet<User>("/api/users/me")
        if (!isAdmin(currentUser)) {
          clearTokens()
          if (active) {
            setUser(null)
          }
        } else if (active) {
          setUser(currentUser)
        }
      } catch {
        clearTokens()
        if (active) {
          setUser(null)
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    void restoreSession()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    function handleExpired() {
      setUser(null)
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpired)
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const tokens = await loginRequest(email, password)
    setTokens(tokens.accessToken, tokens.refreshToken)

    try {
      const currentUser = await apiGet<User>("/api/users/me")
      if (!isAdmin(currentUser)) {
        await logoutRequest().catch(() => undefined)
        clearTokens()
        throw new Error("This account does not have admin access.")
      }
      setUser(currentUser)
    } catch (error) {
      if (!(error instanceof Error && error.message === "This account does not have admin access.")) {
        clearTokens()
      }
      throw error
    }
  }, [])

  const signOut = useCallback(async () => {
    try {
      await logoutRequest()
    } catch {
      // Local sign-out must still complete if the session is already invalid.
    } finally {
      clearTokens()
      setUser(null)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider")
  }
  return context
}

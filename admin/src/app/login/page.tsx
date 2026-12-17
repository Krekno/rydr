"use client"

import { useAuth } from "@/components/AuthProvider"
import { Notice } from "@/components/States"
import { errorMessage } from "@/lib/format"
import { useRouter } from "next/navigation"
import { useEffect, useState, type SubmitEvent } from "react"

export default function LoginPage() {
  const { user, isLoading, signIn } = useAuth()
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isLoading && user) {
      router.replace("/")
    }
  }, [isLoading, router, user])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!email.trim() || !password) {
      setError("Enter your admin email and password.")
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      await signIn(email.trim(), password)
      router.replace("/")
    } catch (signInError) {
      setError(errorMessage(signInError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <span className="brand-mark">rydr</span>{" "}
          <span className="brand-sub">admin</span>
        </div>
        <h1 className="login-title">Sign in</h1>
        <p className="login-subtitle">
          Operations console for users, drivers, trips, and payments.
        </p>

        <form className="login-form" onSubmit={handleSubmit}>
          {error ? <Notice>{error}</Notice> : null}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              className="input"
              type="email"
              autoComplete="username"
              placeholder="admin@rydr.test"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              className="input"
              type="password"
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="login-footnote">
          Use the bootstrap admin account created by user-service. Rider and driver
          accounts cannot access this panel.
        </p>
      </section>
    </main>
  )
}

"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, type ReactNode } from "react"
import { useAuth } from "./AuthProvider"

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/users", label: "Users" },
  { href: "/drivers", label: "Drivers" },
  { href: "/trips", label: "Trips" },
  { href: "/payments", label: "Payments" }
]

function isActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/"
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const { user, isLoading, signOut } = useAuth()
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login")
    }
  }, [isLoading, router, user])

  async function handleSignOut() {
    await signOut()
    router.replace("/login")
  }

  if (isLoading) {
    return (
      <div className="fullscreen-state">
        <span className="brand-mark">rydr</span>
        <span className="spinner" aria-hidden="true" />
        <span>Loading admin session…</span>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand">
          <span className="brand-mark">rydr</span>
          <span className="brand-sub">admin</span>
        </Link>

        <nav className="nav" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link${isActive(pathname, item.href) ? " nav-link-active" : ""}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="sidebar-session-label">Signed in as</span>
          <strong>
            {user.firstName} {user.lastName}
          </strong>
          <span className="sidebar-email">{user.email}</span>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <span className="topbar-title">Operations console</span>
          <div className="topbar-user">
            <span className="topbar-email">{user.email}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleSignOut()}
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  )
}

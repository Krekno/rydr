import type { ReactNode } from "react"

export function LoadingBlock({ message = "Loading…" }: { message?: string }) {
  return (
    <div className="state">
      <span className="spinner" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}

export function ErrorBlock({
  message,
  onRetry
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="state">
      <strong>Something went wrong</strong>
      <span>{message}</span>
      {onRetry ? (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  )
}

export function EmptyBlock({
  title,
  message
}: {
  title: string
  message?: string
}) {
  return (
    <div className="state">
      <strong>{title}</strong>
      {message ? <span>{message}</span> : null}
    </div>
  )
}

export function Notice({
  tone = "error",
  children
}: {
  tone?: "error" | "success" | "info"
  children: ReactNode
}) {
  return (
    <div className={`notice notice-${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </div>
  )
}

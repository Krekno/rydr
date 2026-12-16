import type { ReactNode } from "react"

export function DetailList({ children }: { children: ReactNode }) {
  return <dl className="detail-list">{children}</dl>
}

export function DetailRow({
  label,
  children
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="detail-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

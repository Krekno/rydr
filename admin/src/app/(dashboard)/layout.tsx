import { DashboardShell } from "@/components/DashboardShell"
import type { ReactNode } from "react"

export const instant = false

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>
}

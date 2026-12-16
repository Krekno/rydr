type Tone = "neutral" | "dark" | "success" | "warning" | "danger"

const STATUS_LABELS: Record<string, string> = {
  REQUESTED: "Requested",
  NO_DRIVER_AVAILABLE: "No driver available",
  DRIVER_ASSIGNED: "Driver assigned",
  DRIVER_ARRIVED: "Driver arrived",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  AVAILABLE: "Available",
  OFFLINE: "Offline",
  ON_TRIP: "On trip",
  PENDING: "Pending",
  SUCCESS: "Success",
  FAILED: "Failed",
  VERIFIED: "Verified",
  UNVERIFIED: "Pending verification"
}

const STATUS_TONES: Record<string, Tone> = {
  REQUESTED: "neutral",
  NO_DRIVER_AVAILABLE: "danger",
  DRIVER_ASSIGNED: "dark",
  DRIVER_ARRIVED: "warning",
  IN_PROGRESS: "warning",
  COMPLETED: "success",
  CANCELLED: "danger",
  AVAILABLE: "success",
  OFFLINE: "neutral",
  ON_TRIP: "warning",
  PENDING: "warning",
  SUCCESS: "success",
  FAILED: "danger",
  VERIFIED: "success",
  UNVERIFIED: "warning"
}

export function StatusPill({ status }: { status: string }) {
  const tone = STATUS_TONES[status] ?? "neutral"
  const label = STATUS_LABELS[status] ?? status.replaceAll("_", " ").toLowerCase()

  return <span className={`pill pill-${tone}`}>{label}</span>
}

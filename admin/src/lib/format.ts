const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC"
})

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC"
})

const numberFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return "—"
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return "—"
  }

  return `${dateTimeFormatter.format(date)} UTC`
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return "—"
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return "—"
  }

  return dateFormatter.format(date)
}

export function formatMoney(
  amount: number | string | null | undefined,
  currency = "TRY"
): string {
  if (amount === null || amount === undefined) {
    return "—"
  }

  const numeric = Number(amount)
  if (!Number.isFinite(numeric)) {
    return "—"
  }

  return `${numberFormatter.format(numeric)} ${currency}`
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return "—"
  }

  return new Intl.NumberFormat("en-US").format(value)
}

export function shortId(value: string | null | undefined): string {
  if (!value) {
    return "—"
  }

  return value.slice(0, 8)
}

export function fullName(
  firstName: string | null | undefined,
  lastName: string | null | undefined
): string {
  return [firstName, lastName].filter(Boolean).join(" ") || "—"
}

export function formatPhone(
  countryCode: string | null | undefined,
  phoneNumber: string | null | undefined
): string {
  return [countryCode, phoneNumber].filter(Boolean).join(" ") || "—"
}

export function formatCoordinates(latitude: number, longitude: number): string {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  return "Something went wrong."
}

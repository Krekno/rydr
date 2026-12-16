import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiGet, apiPatch } from "./api"
import type {
  AdminTripFilters,
  Driver,
  PageResponse,
  Payment,
  PaymentStats,
  Trip,
  TripStats,
  User
} from "./types"

export const adminKeys = {
  all: ["admin"] as const,
  users: (page: number, size: number) =>
    ["admin", "users", page, size] as const,
  user: (id: string) => ["admin", "users", id] as const,
  drivers: (verified: boolean | null) =>
    ["admin", "drivers", verified] as const,
  driversAll: ["admin", "drivers"] as const,
  trips: (filters: Required<Pick<AdminTripFilters, "page" | "size">> & Omit<AdminTripFilters, "page" | "size">) =>
    [
      "admin",
      "trips",
      filters.page,
      filters.size,
      filters.status ?? "",
      filters.customerId ?? "",
      filters.driverId ?? ""
    ] as const,
  trip: (id: string) => ["admin", "trips", id] as const,
  tripStats: ["admin", "trip-stats"] as const,
  payments: (page: number, size: number) =>
    ["admin", "payments", page, size] as const,
  payment: (id: string) => ["admin", "payments", id] as const,
  paymentStats: ["admin", "payment-stats"] as const
}

function pageQuery(page: number, size: number): string {
  return new URLSearchParams({
    page: String(page),
    size: String(size)
  }).toString()
}

export function useAdminUsers(page: number, size = 20) {
  return useQuery<PageResponse<User>>({
    queryKey: adminKeys.users(page, size),
    queryFn: () => apiGet<PageResponse<User>>(`/api/admin/users?${pageQuery(page, size)}`)
  })
}

export function useAdminUser(id: string) {
  return useQuery<User>({
    queryKey: adminKeys.user(id),
    queryFn: () => apiGet<User>(`/api/admin/users/${id}`),
    enabled: Boolean(id)
  })
}

export function useAdminDrivers(verified: boolean | null) {
  return useQuery<Driver[]>({
    queryKey: adminKeys.drivers(verified),
    queryFn: () => {
      const query = verified === null ? "" : `?verified=${verified}`
      return apiGet<Driver[]>(`/api/admin/drivers${query}`)
    }
  })
}

interface VerifyDriverVariables {
  driverId: string
  verified: boolean
}

export function useVerifyDriver() {
  const queryClient = useQueryClient()

  return useMutation<Driver, Error, VerifyDriverVariables>({
    mutationFn: ({ driverId, verified }) =>
      apiPatch<Driver>(
        `/api/admin/drivers/${driverId}/verify?verified=${verified}`
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.driversAll })
    }
  })
}

export function useAdminTrips(
  filters: AdminTripFilters & { page: number; size: number }
) {
  return useQuery<PageResponse<Trip>>({
    queryKey: adminKeys.trips(filters),
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(filters.page),
        size: String(filters.size)
      })
      if (filters.status) {
        params.set("status", filters.status)
      }
      if (filters.customerId?.trim()) {
        params.set("customerId", filters.customerId.trim())
      }
      if (filters.driverId?.trim()) {
        params.set("driverId", filters.driverId.trim())
      }
      return apiGet<PageResponse<Trip>>(`/api/admin/trips?${params.toString()}`)
    }
  })
}

export function useAdminTrip(id: string) {
  return useQuery<Trip>({
    queryKey: adminKeys.trip(id),
    queryFn: () => apiGet<Trip>(`/api/admin/trips/${id}`),
    enabled: Boolean(id)
  })
}

export function useTripStats() {
  return useQuery<TripStats>({
    queryKey: adminKeys.tripStats,
    queryFn: () => apiGet<TripStats>("/api/admin/trips/stats")
  })
}

export function useAdminPayments(page: number, size = 20) {
  return useQuery<PageResponse<Payment>>({
    queryKey: adminKeys.payments(page, size),
    queryFn: () =>
      apiGet<PageResponse<Payment>>(`/api/admin/payments?${pageQuery(page, size)}`)
  })
}

export function useAdminPayment(id: string) {
  return useQuery<Payment>({
    queryKey: adminKeys.payment(id),
    queryFn: () => apiGet<Payment>(`/api/admin/payments/${id}`),
    enabled: Boolean(id)
  })
}

export function usePaymentStats() {
  return useQuery<PaymentStats>({
    queryKey: adminKeys.paymentStats,
    queryFn: () => apiGet<PaymentStats>("/api/admin/payments/stats")
  })
}

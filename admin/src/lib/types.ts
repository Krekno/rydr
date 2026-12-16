export type UserRole = "ROLE_USER" | "ROLE_DRIVER" | "ROLE_ADMIN"

export interface User {
  id: string
  firstName: string
  lastName: string
  email: string
  countryCode: string
  phoneNumber: string
  role: UserRole
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
}

export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export type DriverStatus = "OFFLINE" | "AVAILABLE" | "ON_TRIP"

export interface Vehicle {
  id: string
  make: string
  model: string
  year: number
  color: string
  licensePlate: string
}

export interface Driver {
  id: string
  userId: string
  firstName: string
  lastName: string
  email: string
  countryCode: string
  phoneNumber: string
  status: DriverStatus
  ratingAverage: number | null
  ratingCount: number
  isVerified: boolean
  createdAt: string
  vehicles: Vehicle[]
}

export type TripStatus =
  | "REQUESTED"
  | "NO_DRIVER_AVAILABLE"
  | "DRIVER_ASSIGNED"
  | "DRIVER_ARRIVED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"

export interface Trip {
  id: string
  customerId: string
  driverId: string | null
  status: TripStatus
  pickupLatitude: number
  pickupLongitude: number
  destinationLatitude: number
  destinationLongitude: number
  fare: number
  createdAt: string
  startedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
}

export interface TripStats {
  total: number
  requested: number
  noDriverAvailable: number
  driverAssigned: number
  driverArrived: number
  inProgress: number
  completed: number
  cancelled: number
}

export type PaymentStatus = "PENDING" | "SUCCESS" | "FAILED"

export interface Payment {
  id: string
  tripId: string
  passengerId: string
  amount: number | null
  currency: string
  iyzicoPaymentId: string | null
  conversationId: string | null
  status: PaymentStatus
  errorCode: string | null
  errorMessage: string | null
  createdAt: string
  updatedAt: string
}

export interface PaymentStats {
  total: number
  success: number
  failed: number
  pending: number
  totalPaidAmount: number | null
}

export interface AdminTripFilters {
  status?: TripStatus | ""
  customerId?: string
  driverId?: string
  page?: number
  size?: number
}

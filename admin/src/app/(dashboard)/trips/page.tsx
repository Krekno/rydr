"use client"

import { PageHeader } from "@/components/PageHeader"
import { Pagination } from "@/components/Pagination"
import { StatusPill } from "@/components/StatusPill"
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/States"
import {
  errorMessage,
  formatDateTime,
  formatMoney,
  shortId
} from "@/lib/format"
import { useAdminTrips } from "@/lib/queries"
import type { TripStatus } from "@/lib/types"
import Link from "next/link"
import { useState, type SubmitEvent } from "react"

const PAGE_SIZE = 20
const STATUS_OPTIONS: { value: TripStatus; label: string }[] = [
  { value: "REQUESTED", label: "Requested" },
  { value: "NO_DRIVER_AVAILABLE", label: "No driver available" },
  { value: "DRIVER_ASSIGNED", label: "Driver assigned" },
  { value: "DRIVER_ARRIVED", label: "Driver arrived" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" }
]

export default function TripsPage() {
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState<TripStatus | "">("")
  const [customerInput, setCustomerInput] = useState("")
  const [driverInput, setDriverInput] = useState("")
  const [appliedCustomer, setAppliedCustomer] = useState("")
  const [appliedDriver, setAppliedDriver] = useState("")

  const tripsQuery = useAdminTrips({
    page,
    size: PAGE_SIZE,
    status,
    customerId: appliedCustomer,
    driverId: appliedDriver
  })

  function applyFilters(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setAppliedCustomer(customerInput.trim())
    setAppliedDriver(driverInput.trim())
    setPage(0)
  }

  function clearFilters() {
    setStatus("")
    setCustomerInput("")
    setDriverInput("")
    setAppliedCustomer("")
    setAppliedDriver("")
    setPage(0)
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Operations"
        title="Trips"
        subtitle="Inspect trip status, fare, customer, and assigned driver."
      />

      <form className="filter-bar" onSubmit={applyFilters}>
        <div className="field">
          <label htmlFor="trip-status">Status</label>
          <select
            id="trip-status"
            className="select"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as TripStatus | "")
              setPage(0)
            }}
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="customer-id">Customer ID</label>
          <input
            id="customer-id"
            className="input"
            placeholder="UUID"
            value={customerInput}
            onChange={(event) => setCustomerInput(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="driver-id">Driver ID</label>
          <input
            id="driver-id"
            className="input"
            placeholder="UUID"
            value={driverInput}
            onChange={(event) => setDriverInput(event.target.value)}
          />
        </div>

        <div className="filter-actions">
          <button type="submit" className="btn btn-primary">
            Apply filters
          </button>
          <button type="button" className="btn btn-secondary" onClick={clearFilters}>
            Clear
          </button>
        </div>
      </form>

      {tripsQuery.isLoading ? (
        <LoadingBlock message="Loading trips…" />
      ) : tripsQuery.isError ? (
        <ErrorBlock
          message={errorMessage(tripsQuery.error)}
          onRetry={() => void tripsQuery.refetch()}
        />
      ) : tripsQuery.data?.content.length ? (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Trip</th>
                  <th>Status</th>
                  <th>Customer</th>
                  <th>Driver</th>
                  <th>Fare</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {tripsQuery.data.content.map((trip) => (
                  <tr key={trip.id}>
                    <td>
                      <Link href={`/trips/${trip.id}`} className="inline-link mono">
                        {shortId(trip.id)}
                      </Link>
                    </td>
                    <td>
                      <StatusPill status={trip.status} />
                    </td>
                    <td>
                      <span className="mono">{shortId(trip.customerId)}</span>
                    </td>
                    <td>
                      {trip.driverId ? (
                        <span className="mono">{shortId(trip.driverId)}</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>{formatMoney(trip.fare)}</td>
                    <td>{formatDateTime(trip.createdAt)}</td>
                    <td>
                      <div className="table-actions">
                        <Link href={`/trips/${trip.id}`} className="btn btn-secondary btn-sm">
                          View
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={tripsQuery.data.page}
            totalPages={tripsQuery.data.totalPages}
            totalElements={tripsQuery.data.totalElements}
            onPageChange={setPage}
          />
        </>
      ) : (
        <EmptyBlock
          title="No trips found"
          message="Try changing the status or clearing the filters."
        />
      )}
    </div>
  )
}

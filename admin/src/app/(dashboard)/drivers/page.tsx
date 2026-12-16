"use client"

import { PageHeader } from "@/components/PageHeader"
import { StatusPill } from "@/components/StatusPill"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Notice
} from "@/components/States"
import {
  errorMessage,
  formatPhone,
  fullName,
  shortId
} from "@/lib/format"
import { useAdminDrivers, useVerifyDriver } from "@/lib/queries"
import type { Driver } from "@/lib/types"
import { useState } from "react"

type VerificationFilter = "all" | "verified" | "pending"

const FILTERS: { value: VerificationFilter; label: string }[] = [
  { value: "all", label: "All drivers" },
  { value: "verified", label: "Verified" },
  { value: "pending", label: "Pending" }
]

function filterToVerified(filter: VerificationFilter): boolean | null {
  if (filter === "verified") return true
  if (filter === "pending") return false
  return null
}

function ratingLabel(driver: Driver): string {
  if (driver.ratingCount > 0 && driver.ratingAverage !== null) {
    return `${driver.ratingAverage.toFixed(1)} (${driver.ratingCount})`
  }
  return "New driver"
}

export default function DriversPage() {
  const [filter, setFilter] = useState<VerificationFilter>("all")
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)
  const driversQuery = useAdminDrivers(filterToVerified(filter))
  const verifyDriver = useVerifyDriver()

  async function toggleVerification(driver: Driver) {
    setActionError(null)
    setActionSuccess(null)

    try {
      await verifyDriver.mutateAsync({
        driverId: driver.id,
        verified: !driver.isVerified
      })
      setActionSuccess(
        `${fullName(driver.firstName, driver.lastName)} is now ${
          driver.isVerified ? "unverified" : "verified"
        }.`
      )
    } catch (error) {
      setActionError(errorMessage(error))
    }
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Fleet"
        title="Drivers"
        subtitle="Review driver accounts and manage verification status."
      />

      <div className="filter-bar">
        <div className="filter-actions">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`btn btn-sm ${
                filter === item.value ? "btn-primary" : "btn-secondary"
              }`}
              onClick={() => {
                setFilter(item.value)
                setActionError(null)
                setActionSuccess(null)
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {actionError ? <Notice>{actionError}</Notice> : null}
      {actionSuccess ? <Notice tone="success">{actionSuccess}</Notice> : null}

      {driversQuery.isLoading ? (
        <LoadingBlock message="Loading drivers…" />
      ) : driversQuery.isError ? (
        <ErrorBlock
          message={errorMessage(driversQuery.error)}
          onRetry={() => void driversQuery.refetch()}
        />
      ) : driversQuery.data?.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Driver</th>
                <th>Phone</th>
                <th>Status</th>
                <th>Rating</th>
                <th>Verification</th>
                <th>Vehicles</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {driversQuery.data.map((driver) => {
                const busy =
                  verifyDriver.isPending &&
                  verifyDriver.variables?.driverId === driver.id

                return (
                  <tr key={driver.id}>
                    <td>
                      <div className="person-cell">
                        <strong>{fullName(driver.firstName, driver.lastName)}</strong>
                        <span>{driver.email}</span>
                      </div>
                    </td>
                    <td>{formatPhone(driver.countryCode, driver.phoneNumber)}</td>
                    <td>
                      <StatusPill status={driver.status} />
                    </td>
                    <td>{ratingLabel(driver)}</td>
                    <td>
                      <StatusPill status={driver.isVerified ? "VERIFIED" : "UNVERIFIED"} />
                    </td>
                    <td>
                      {driver.vehicles.length > 0 ? (
                        <div className="person-cell">
                          <strong>{driver.vehicles.length}</strong>
                          <span>
                            {driver.vehicles[0].make} {driver.vehicles[0].model} ·{" "}
                            {driver.vehicles[0].licensePlate}
                          </span>
                        </div>
                      ) : (
                        <span className="muted">None</span>
                      )}
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            driver.isVerified ? "btn-secondary" : "btn-primary"
                          }`}
                          disabled={busy}
                          onClick={() => void toggleVerification(driver)}
                        >
                          {busy
                            ? "Updating…"
                            : driver.isVerified
                              ? "Unverify"
                              : "Verify"}
                        </button>
                        <span className="mono subtle">{shortId(driver.id)}</span>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyBlock
          title="No drivers found"
          message={
            filter === "pending"
              ? "There are no driver applications waiting for verification."
              : "Driver accounts will appear here."
          }
        />
      )}
    </div>
  )
}

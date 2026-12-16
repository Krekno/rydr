"use client"

import { DetailList, DetailRow } from "@/components/DetailList"
import { PageHeader } from "@/components/PageHeader"
import { StatusPill } from "@/components/StatusPill"
import { ErrorBlock, LoadingBlock } from "@/components/States"
import {
  formatDateTime,
  formatMoney,
  formatNumber,
  errorMessage,
  shortId
} from "@/lib/format"
import {
  useAdminDrivers,
  useAdminTrips,
  useAdminUsers,
  usePaymentStats,
  useTripStats
} from "@/lib/queries"
import Link from "next/link"

export default function OverviewPage() {
  const usersQuery = useAdminUsers(0, 1)
  const driversQuery = useAdminDrivers(null)
  const tripStatsQuery = useTripStats()
  const paymentStatsQuery = usePaymentStats()
  const recentTripsQuery = useAdminTrips({ page: 0, size: 5 })

  const isLoading =
    usersQuery.isLoading ||
    driversQuery.isLoading ||
    tripStatsQuery.isLoading ||
    paymentStatsQuery.isLoading ||
    recentTripsQuery.isLoading

  const error =
    usersQuery.error ||
    driversQuery.error ||
    tripStatsQuery.error ||
    paymentStatsQuery.error ||
    recentTripsQuery.error

  function retryAll() {
    void usersQuery.refetch()
    void driversQuery.refetch()
    void tripStatsQuery.refetch()
    void paymentStatsQuery.refetch()
    void recentTripsQuery.refetch()
  }

  const tripStats = tripStatsQuery.data
  const paymentStats = paymentStatsQuery.data
  const drivers = driversQuery.data ?? []
  const verifiedDrivers = drivers.filter((driver) => driver.isVerified).length
  const pendingDrivers = drivers.length - verifiedDrivers
  const activeTrips = tripStats
    ? tripStats.requested +
      tripStats.driverAssigned +
      tripStats.driverArrived +
      tripStats.inProgress
    : 0

  return (
    <div className="page">
      <PageHeader
        eyebrow="Dashboard"
        title="Overview"
        subtitle="Live operational summary of users, drivers, trips, and payments."
      />

      {isLoading ? (
        <LoadingBlock message="Loading platform overview…" />
      ) : error || !tripStats || !paymentStats || !usersQuery.data ? (
        <ErrorBlock message={errorMessage(error)} onRetry={retryAll} />
      ) : (
        <>
          <section className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">Total users</span>
              <span className="stat-value">
                {formatNumber(usersQuery.data.totalElements)}
              </span>
              <span className="stat-meta">Registered accounts</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Drivers</span>
              <span className="stat-value">{formatNumber(drivers.length)}</span>
              <span className="stat-meta">
                {verifiedDrivers} verified · {pendingDrivers} pending
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Total trips</span>
              <span className="stat-value">{formatNumber(tripStats.total)}</span>
              <span className="stat-meta">{tripStats.completed} completed</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Active trips</span>
              <span className="stat-value">{formatNumber(activeTrips)}</span>
              <span className="stat-meta">Requested, assigned, or in progress</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Total payments</span>
              <span className="stat-value">
                {formatNumber(paymentStats.total)}
              </span>
              <span className="stat-meta">
                {paymentStats.success} successful
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Paid amount</span>
              <span className="stat-value">
                {formatMoney(paymentStats.totalPaidAmount)}
              </span>
              <span className="stat-meta">Successful charges</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Failed payments</span>
              <span className="stat-value">
                {formatNumber(paymentStats.failed)}
              </span>
              <span className="stat-meta">{paymentStats.pending} pending</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Cancelled trips</span>
              <span className="stat-value">
                {formatNumber(tripStats.cancelled)}
              </span>
              <span className="stat-meta">
                {tripStats.noDriverAvailable} with no driver
              </span>
            </div>
          </section>

          <section className="two-col">
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Trip status</h2>
                  <p className="card-subtitle">Breakdown across all trips</p>
                </div>
              </div>
              <DetailList>
                <DetailRow label="Requested">
                  {formatNumber(tripStats.requested)}
                </DetailRow>
                <DetailRow label="No driver available">
                  {formatNumber(tripStats.noDriverAvailable)}
                </DetailRow>
                <DetailRow label="Driver assigned">
                  {formatNumber(tripStats.driverAssigned)}
                </DetailRow>
                <DetailRow label="Driver arrived">
                  {formatNumber(tripStats.driverArrived)}
                </DetailRow>
                <DetailRow label="In progress">
                  {formatNumber(tripStats.inProgress)}
                </DetailRow>
                <DetailRow label="Completed">
                  {formatNumber(tripStats.completed)}
                </DetailRow>
                <DetailRow label="Cancelled">
                  {formatNumber(tripStats.cancelled)}
                </DetailRow>
              </DetailList>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Payments</h2>
                  <p className="card-subtitle">Current payment outcomes</p>
                </div>
              </div>
              <DetailList>
                <DetailRow label="Successful">
                  {formatNumber(paymentStats.success)}
                </DetailRow>
                <DetailRow label="Pending">
                  {formatNumber(paymentStats.pending)}
                </DetailRow>
                <DetailRow label="Failed">
                  {formatNumber(paymentStats.failed)}
                </DetailRow>
                <DetailRow label="Total paid">
                  {formatMoney(paymentStats.totalPaidAmount)}
                </DetailRow>
                <DetailRow label="Total records">
                  {formatNumber(paymentStats.total)}
                </DetailRow>
              </DetailList>
            </div>
          </section>

          <section className="section-stack">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title">Recent trips</h2>
                <p className="card-subtitle">Latest five trip requests</p>
              </div>
              <Link href="/trips" className="btn btn-secondary btn-sm">
                View all trips
              </Link>
            </div>

            {recentTripsQuery.data?.content.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Trip</th>
                      <th>Status</th>
                      <th>Fare</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTripsQuery.data.content.map((trip) => (
                      <tr key={trip.id}>
                        <td>
                          <Link href={`/trips/${trip.id}`} className="inline-link mono">
                            {shortId(trip.id)}
                          </Link>
                        </td>
                        <td>
                          <StatusPill status={trip.status} />
                        </td>
                        <td>{formatMoney(trip.fare)}</td>
                        <td>{formatDateTime(trip.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="card muted">No trips have been created yet.</div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

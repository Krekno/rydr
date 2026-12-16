"use client"

import { PageHeader } from "@/components/PageHeader"
import { Pagination } from "@/components/Pagination"
import { StatusPill } from "@/components/StatusPill"
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/States"
import {
  errorMessage,
  formatDateTime,
  formatMoney,
  formatNumber,
  shortId
} from "@/lib/format"
import { useAdminPayments, usePaymentStats } from "@/lib/queries"
import Link from "next/link"
import { useState } from "react"

const PAGE_SIZE = 20

export default function PaymentsPage() {
  const [page, setPage] = useState(0)
  const paymentsQuery = useAdminPayments(page, PAGE_SIZE)
  const statsQuery = usePaymentStats()
  const stats = statsQuery.data

  return (
    <div className="page">
      <PageHeader
        eyebrow="Finance"
        title="Payments"
        subtitle="Inspect Iyzico charges, failures, and pending payments."
      />

      {stats ? (
        <section className="stats-grid">
          <div className="stat-card">
            <span className="stat-label">Total payments</span>
            <span className="stat-value">{formatNumber(stats.total)}</span>
            <span className="stat-meta">All payment records</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Paid amount</span>
            <span className="stat-value">{formatMoney(stats.totalPaidAmount)}</span>
            <span className="stat-meta">{stats.success} successful</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Pending</span>
            <span className="stat-value">{formatNumber(stats.pending)}</span>
            <span className="stat-meta">Awaiting result</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Failed</span>
            <span className="stat-value">{formatNumber(stats.failed)}</span>
            <span className="stat-meta">Unsuccessful charges</span>
          </div>
        </section>
      ) : null}

      {paymentsQuery.isLoading ? (
        <LoadingBlock message="Loading payments…" />
      ) : paymentsQuery.isError ? (
        <ErrorBlock
          message={errorMessage(paymentsQuery.error)}
          onRetry={() => void paymentsQuery.refetch()}
        />
      ) : paymentsQuery.data?.content.length ? (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Trip</th>
                  <th>Passenger</th>
                  <th>Amount</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {paymentsQuery.data.content.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      <Link href={`/payments/${payment.id}`} className="inline-link mono">
                        {shortId(payment.id)}
                      </Link>
                    </td>
                    <td>
                      <StatusPill status={payment.status} />
                    </td>
                    <td>
                      <Link href={`/trips/${payment.tripId}`} className="inline-link mono">
                        {shortId(payment.tripId)}
                      </Link>
                    </td>
                    <td>
                      <span className="mono">{shortId(payment.passengerId)}</span>
                    </td>
                    <td>{formatMoney(payment.amount, payment.currency)}</td>
                    <td>{formatDateTime(payment.createdAt)}</td>
                    <td>
                      <div className="table-actions">
                        <Link
                          href={`/payments/${payment.id}`}
                          className="btn btn-secondary btn-sm"
                        >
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
            page={paymentsQuery.data.page}
            totalPages={paymentsQuery.data.totalPages}
            totalElements={paymentsQuery.data.totalElements}
            onPageChange={setPage}
          />
        </>
      ) : (
        <EmptyBlock
          title="No payments yet"
          message="Completed trips will produce payment records here."
        />
      )}
    </div>
  )
}

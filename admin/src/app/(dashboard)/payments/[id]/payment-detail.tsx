"use client"

import { DetailList, DetailRow } from "@/components/DetailList"
import { PageHeader } from "@/components/PageHeader"
import { StatusPill } from "@/components/StatusPill"
import { ErrorBlock, LoadingBlock, Notice } from "@/components/States"
import {
  errorMessage,
  formatDateTime,
  formatMoney,
  shortId
} from "@/lib/format"
import { useAdminPayment } from "@/lib/queries"
import Link from "next/link"

export function PaymentDetail({ id }: { id: string }) {
  const paymentQuery = useAdminPayment(id)
  const payment = paymentQuery.data

  return (
    <div className="page">
      <Link href="/payments" className="back-link">
        ← Back to payments
      </Link>

      {paymentQuery.isLoading ? (
        <LoadingBlock message="Loading payment…" />
      ) : paymentQuery.isError || !payment ? (
        <ErrorBlock
          message={errorMessage(paymentQuery.error)}
          onRetry={() => void paymentQuery.refetch()}
        />
      ) : (
        <>
          <PageHeader
            eyebrow="Payment"
            title={shortId(payment.id)}
            subtitle={`Created ${formatDateTime(payment.createdAt)}`}
            actions={<StatusPill status={payment.status} />}
          />

          {payment.errorMessage ? (
            <Notice>
              {payment.errorCode ? `${payment.errorCode}: ` : ""}
              {payment.errorMessage}
            </Notice>
          ) : null}

          <div className="two-col">
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Charge</h2>
                  <p className="card-subtitle">Amount, status, and provider reference</p>
                </div>
              </div>
              <DetailList>
                <DetailRow label="Payment ID">
                  <span className="mono">{payment.id}</span>
                </DetailRow>
                <DetailRow label="Status">
                  <StatusPill status={payment.status} />
                </DetailRow>
                <DetailRow label="Amount">
                  {formatMoney(payment.amount, payment.currency)}
                </DetailRow>
                <DetailRow label="Currency">{payment.currency}</DetailRow>
                <DetailRow label="Iyzico payment ID">
                  {payment.iyzicoPaymentId ? (
                    <span className="mono">{payment.iyzicoPaymentId}</span>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </DetailRow>
                <DetailRow label="Conversation ID">
                  {payment.conversationId ? (
                    <span className="mono">{payment.conversationId}</span>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </DetailRow>
              </DetailList>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">References</h2>
                  <p className="card-subtitle">Related trip, passenger, and timestamps</p>
                </div>
              </div>
              <DetailList>
                <DetailRow label="Trip ID">
                  <Link href={`/trips/${payment.tripId}`} className="inline-link mono">
                    {payment.tripId}
                  </Link>
                </DetailRow>
                <DetailRow label="Passenger ID">
                  <span className="mono">{payment.passengerId}</span>
                </DetailRow>
                <DetailRow label="Created">
                  {formatDateTime(payment.createdAt)}
                </DetailRow>
                <DetailRow label="Updated">
                  {formatDateTime(payment.updatedAt)}
                </DetailRow>
                <DetailRow label="Error code">
                  {payment.errorCode ?? <span className="muted">—</span>}
                </DetailRow>
              </DetailList>
              <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link href={`/trips/${payment.tripId}`} className="btn btn-secondary btn-sm">
                  View trip
                </Link>
                <Link
                  href={`/users/${payment.passengerId}`}
                  className="btn btn-secondary btn-sm"
                >
                  View passenger
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

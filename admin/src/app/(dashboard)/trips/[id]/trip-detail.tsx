"use client"

import { DetailList, DetailRow } from "@/components/DetailList"
import { PageHeader } from "@/components/PageHeader"
import { StatusPill } from "@/components/StatusPill"
import { ErrorBlock, LoadingBlock } from "@/components/States"
import {
  errorMessage,
  formatCoordinates,
  formatDateTime,
  formatMoney,
  shortId
} from "@/lib/format"
import { useAdminTrip } from "@/lib/queries"
import Link from "next/link"

export function TripDetail({ id }: { id: string }) {
  const tripQuery = useAdminTrip(id)
  const trip = tripQuery.data

  return (
    <div className="page">
      <Link href="/trips" className="back-link">
        ← Back to trips
      </Link>

      {tripQuery.isLoading ? (
        <LoadingBlock message="Loading trip…" />
      ) : tripQuery.isError || !trip ? (
        <ErrorBlock
          message={errorMessage(tripQuery.error)}
          onRetry={() => void tripQuery.refetch()}
        />
      ) : (
        <>
          <PageHeader
            eyebrow="Trip"
            title={shortId(trip.id)}
            subtitle={`Created ${formatDateTime(trip.createdAt)}`}
            actions={<StatusPill status={trip.status} />}
          />

          <div className="two-col">
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Summary</h2>
                  <p className="card-subtitle">Fare and lifecycle timestamps</p>
                </div>
              </div>
              <DetailList>
                <DetailRow label="Trip ID">
                  <span className="mono">{trip.id}</span>
                </DetailRow>
                <DetailRow label="Status">
                  <StatusPill status={trip.status} />
                </DetailRow>
                <DetailRow label="Fare">{formatMoney(trip.fare)}</DetailRow>
                <DetailRow label="Created">
                  {formatDateTime(trip.createdAt)}
                </DetailRow>
                <DetailRow label="Started">
                  {formatDateTime(trip.startedAt)}
                </DetailRow>
                <DetailRow label="Completed">
                  {formatDateTime(trip.completedAt)}
                </DetailRow>
                <DetailRow label="Cancelled">
                  {formatDateTime(trip.cancelledAt)}
                </DetailRow>
              </DetailList>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Participants</h2>
                  <p className="card-subtitle">Customer and assigned driver</p>
                </div>
              </div>
              <DetailList>
                <DetailRow label="Customer ID">
                  <span className="mono">{trip.customerId}</span>
                </DetailRow>
                <DetailRow label="Driver ID">
                  {trip.driverId ? (
                    <span className="mono">{trip.driverId}</span>
                  ) : (
                    <span className="muted">Not assigned</span>
                  )}
                </DetailRow>
              </DetailList>
              <div style={{ marginTop: 16 }}>
                <Link href={`/users/${trip.customerId}`} className="btn btn-secondary btn-sm">
                  View customer
                </Link>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Route</h2>
                <p className="card-subtitle">Pickup and destination coordinates</p>
              </div>
            </div>
            <DetailList>
              <DetailRow label="Pickup">
                {formatCoordinates(trip.pickupLatitude, trip.pickupLongitude)}
              </DetailRow>
              <DetailRow label="Destination">
                {formatCoordinates(trip.destinationLatitude, trip.destinationLongitude)}
              </DetailRow>
            </DetailList>
          </div>
        </>
      )}
    </div>
  )
}

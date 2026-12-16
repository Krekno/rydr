"use client"

import { DetailList, DetailRow } from "@/components/DetailList"
import { PageHeader } from "@/components/PageHeader"
import { ErrorBlock, LoadingBlock } from "@/components/States"
import {
  errorMessage,
  formatPhone,
  fullName
} from "@/lib/format"
import { useAdminUser } from "@/lib/queries"
import Link from "next/link"

function roleLabel(role: string): string {
  if (role === "ROLE_ADMIN") return "Admin"
  if (role === "ROLE_DRIVER") return "Driver"
  return "Rider"
}

export function UserDetail({ id }: { id: string }) {
  const userQuery = useAdminUser(id)

  return (
    <div className="page">
      <Link href="/users" className="back-link">
        ← Back to users
      </Link>

      {userQuery.isLoading ? (
        <LoadingBlock message="Loading user…" />
      ) : userQuery.isError || !userQuery.data ? (
        <ErrorBlock
          message={errorMessage(userQuery.error)}
          onRetry={() => void userQuery.refetch()}
        />
      ) : (
        <>
          <PageHeader
            eyebrow="User"
            title={fullName(userQuery.data.firstName, userQuery.data.lastName)}
            subtitle={userQuery.data.email}
          />

          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Profile</h2>
                <p className="card-subtitle">Account identity and contact details</p>
              </div>
              <span
                className={`pill ${
                  userQuery.data.role === "ROLE_ADMIN" ? "pill-dark" : "pill-neutral"
                }`}
              >
                {roleLabel(userQuery.data.role)}
              </span>
            </div>
            <DetailList>
              <DetailRow label="User ID">
                <span className="mono">{userQuery.data.id}</span>
              </DetailRow>
              <DetailRow label="First name">
                {userQuery.data.firstName}
              </DetailRow>
              <DetailRow label="Last name">{userQuery.data.lastName}</DetailRow>
              <DetailRow label="Email">{userQuery.data.email}</DetailRow>
              <DetailRow label="Phone">
                {formatPhone(userQuery.data.countryCode, userQuery.data.phoneNumber)}
              </DetailRow>
              <DetailRow label="Role">{roleLabel(userQuery.data.role)}</DetailRow>
            </DetailList>
          </div>
        </>
      )}
    </div>
  )
}

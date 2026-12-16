"use client"

import { PageHeader } from "@/components/PageHeader"
import { Pagination } from "@/components/Pagination"
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/States"
import {
  errorMessage,
  formatPhone,
  fullName,
  shortId
} from "@/lib/format"
import { useAdminUsers } from "@/lib/queries"
import type { UserRole } from "@/lib/types"
import Link from "next/link"
import { useState } from "react"

const PAGE_SIZE = 20

function roleLabel(role: UserRole): string {
  switch (role) {
    case "ROLE_ADMIN":
      return "Admin"
    case "ROLE_DRIVER":
      return "Driver"
    default:
      return "Rider"
  }
}

export default function UsersPage() {
  const [page, setPage] = useState(0)
  const usersQuery = useAdminUsers(page, PAGE_SIZE)

  return (
    <div className="page">
      <PageHeader
        eyebrow="People"
        title="Users"
        subtitle="Every registered account across riders, drivers, and admins."
      />

      {usersQuery.isLoading ? (
        <LoadingBlock message="Loading users…" />
      ) : usersQuery.isError ? (
        <ErrorBlock
          message={errorMessage(usersQuery.error)}
          onRetry={() => void usersQuery.refetch()}
        />
      ) : usersQuery.data?.content.length ? (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>User ID</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {usersQuery.data.content.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="person-cell">
                        <strong>{fullName(user.firstName, user.lastName)}</strong>
                        <span className="mono">{shortId(user.id)}</span>
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td>{formatPhone(user.countryCode, user.phoneNumber)}</td>
                    <td>
                      <span
                        className={`pill ${
                          user.role === "ROLE_ADMIN" ? "pill-dark" : "pill-neutral"
                        }`}
                      >
                        {roleLabel(user.role)}
                      </span>
                    </td>
                    <td>
                      <span className="mono">{shortId(user.id)}</span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <Link href={`/users/${user.id}`} className="btn btn-secondary btn-sm">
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
            page={usersQuery.data.page}
            totalPages={usersQuery.data.totalPages}
            totalElements={usersQuery.data.totalElements}
            onPageChange={setPage}
          />
        </>
      ) : (
        <EmptyBlock title="No users found" message="Registered accounts will appear here." />
      )}
    </div>
  )
}

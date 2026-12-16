export function Pagination({
  page,
  totalPages,
  totalElements,
  onPageChange
}: {
  page: number
  totalPages: number
  totalElements: number
  onPageChange: (page: number) => void
}) {
  const displayTotalPages = Math.max(totalPages, 1)

  return (
    <div className="pagination">
      <span>
        Page {page + 1} of {displayTotalPages} · {totalElements} total
      </span>
      <div className="pagination-actions">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 0}
        >
          Previous
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page + 1 >= totalPages}
        >
          Next
        </button>
      </div>
    </div>
  )
}

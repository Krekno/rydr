import { TripDetail } from "./trip-detail"

export default async function TripDetailPage({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <TripDetail id={id} />
}

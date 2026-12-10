import { useDebouncedValue } from "@/lib/useDebouncedValue"
import { useQuery } from "@tanstack/react-query"
import { searchPlaces } from "./nominatim"

export function usePlaceSearch(query: string) {
	const debouncedQuery = useDebouncedValue(query.trim(), 800)

	return useQuery({
		queryKey: ["geocode", "search", debouncedQuery],
		queryFn: () => searchPlaces(debouncedQuery),
		enabled: debouncedQuery.length >= 3,
		staleTime: 5 * 60 * 1000
	})
}

import { DEMO, places } from "@/lib/demo"
import { useDebouncedValue } from "@/lib/useDebouncedValue"
import { useQuery } from "@tanstack/react-query"
import { searchPlaces } from "./nominatim"

export function usePlaceSearch(query: string) {
	const debouncedQuery = useDebouncedValue(query.trim(), DEMO ? 120 : 800)

	return useQuery({
		queryKey: ["geocode", "search", debouncedQuery],
		queryFn: () => DEMO
			? places.filter(p => normalize(p.displayName).includes(normalize(debouncedQuery)))
			: searchPlaces(debouncedQuery),
		enabled: DEMO || debouncedQuery.length >= 3,
		staleTime: 5 * 60 * 1000
	})
}

function normalize(value: string) {
	return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i")
}

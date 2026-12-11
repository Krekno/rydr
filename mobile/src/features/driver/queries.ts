import type { DriverProfile } from "@/types/driver"
import { useQuery } from "@tanstack/react-query"
import { getDriver } from "./api"

export const driverKeys = {
	detail: (driverId: string) => ["driver", "detail", driverId] as const
}

export function useDriver(driverId: string | undefined) {
	return useQuery<DriverProfile>({
		queryKey: driverKeys.detail(driverId ?? "missing"),
		queryFn: () => getDriver(driverId as string),
		enabled: Boolean(driverId),
		staleTime: 60_000
	})
}

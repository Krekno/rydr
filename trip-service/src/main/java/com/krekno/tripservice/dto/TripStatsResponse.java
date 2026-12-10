package com.krekno.tripservice.dto;

public record TripStatsResponse(
        long total,
        long requested,
        long noDriverAvailable,
        long driverAssigned,
        long driverArrived,
        long inProgress,
        long completed,
        long cancelled
) {
}

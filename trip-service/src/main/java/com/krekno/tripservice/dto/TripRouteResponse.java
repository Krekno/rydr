package com.krekno.tripservice.dto;

public record TripRouteResponse(
        double distanceMeters,
        double durationSeconds,
        OsrmResponse.Geometry geometry
) {
}

package com.krekno.tripservice.dto;

import com.krekno.tripservice.entity.Trip;
import com.krekno.tripservice.entity.enums.TripStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record TripResponse(
        UUID id,
        UUID customerId,
        UUID driverId,
        TripStatus status,
        Double pickupLatitude,
        Double pickupLongitude,
        Double destinationLatitude,
        Double destinationLongitude,
        BigDecimal fare,
        Instant createdAt,
        Instant startedAt,
        Instant completedAt,
        Instant cancelledAt
) {
    public static TripResponse from(Trip trip) {
        return new TripResponse(
                trip.getId(),
                trip.getCustomerId(),
                trip.getDriverId(),
                trip.getStatus(),
                trip.getPickupLatitude(),
                trip.getPickupLongitude(),
                trip.getDestinationLatitude(),
                trip.getDestinationLongitude(),
                trip.getFare(),
                trip.getCreatedAt(),
                trip.getStartedAt(),
                trip.getCompletedAt(),
                trip.getCancelledAt()
        );
    }
}

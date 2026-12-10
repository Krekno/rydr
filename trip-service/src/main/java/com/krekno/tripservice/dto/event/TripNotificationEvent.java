package com.krekno.tripservice.dto.event;

import java.time.Instant;
import java.util.UUID;

public record TripNotificationEvent(
        UUID eventId,
        UUID tripId,
        UUID customerId,
        UUID driverId,
        String status,
        Instant occurredAt
) {
}

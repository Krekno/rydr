package com.krekno.ratingservice.client;

import java.util.UUID;

public record TripSummary(
        UUID id,
        UUID customerId,
        UUID driverId,
        String status
) {
}

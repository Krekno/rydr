package com.krekno.tripservice.dto;

import java.math.BigDecimal;

public record TripEstimateResponse(
        double distanceMeters,
        double durationSeconds,
        BigDecimal fare,
        String currency
) {
}

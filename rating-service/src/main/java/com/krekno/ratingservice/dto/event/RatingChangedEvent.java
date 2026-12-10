package com.krekno.ratingservice.dto.event;

import java.util.UUID;

public record RatingChangedEvent(
        UUID eventId,
        UUID driverId,
        double average,
        int count
) {
}

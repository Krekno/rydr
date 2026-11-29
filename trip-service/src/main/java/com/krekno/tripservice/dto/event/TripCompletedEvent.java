package com.krekno.tripservice.dto.event;

import java.math.BigDecimal;
import java.util.UUID;

public record TripCompletedEvent(UUID id,
                                 UUID tripId,
                                 UUID userID,
                                 BigDecimal price) {
}

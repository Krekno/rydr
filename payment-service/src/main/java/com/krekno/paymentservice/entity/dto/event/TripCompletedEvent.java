package com.krekno.paymentservice.entity.dto.event;

import java.math.BigDecimal;
import java.util.UUID;

public record TripCompletedEvent(UUID id,
                                 UUID tripId,
                                 UUID userId,
                                 BigDecimal price) {
}

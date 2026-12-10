package com.krekno.tripservice.dto.event;

import java.time.Instant;
import java.util.UUID;

public record DriverOfferEvent(UUID offerId, UUID tripId, UUID driverId,
                               Double duration, Instant expiresAt) {}

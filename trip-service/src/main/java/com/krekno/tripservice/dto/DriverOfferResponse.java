package com.krekno.tripservice.dto;

import java.time.Instant;
import java.util.UUID;

public record DriverOfferResponse(UUID offerId, UUID tripId, UUID driverId,
                                  Double duration, Instant expiresAt) {}

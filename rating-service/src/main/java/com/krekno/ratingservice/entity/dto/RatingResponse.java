package com.krekno.ratingservice.entity.dto;

import com.krekno.ratingservice.entity.Rating;

import java.time.Instant;
import java.util.UUID;

public record RatingResponse(
        UUID id,
        UUID tripId,
        UUID driverId,
        UUID customerId,
        Integer score,
        String comment,
        Instant createdAt
) {
    public static RatingResponse from(Rating rating) {
        return new RatingResponse(
                rating.getId(),
                rating.getTripId(),
                rating.getDriverId(),
                rating.getCustomerId(),
                rating.getScore(),
                rating.getComment(),
                rating.getCreatedAt()
        );
    }
}

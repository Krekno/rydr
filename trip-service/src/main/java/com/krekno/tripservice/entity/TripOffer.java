package com.krekno.tripservice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "trip_offers")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class TripOffer {
    @Id
    private UUID id;
    @Column(name = "trip_id", nullable = false)
    private UUID tripId;
    @Column(name = "driver_id", nullable = false)
    private UUID driverId;
    @Column(nullable = false)
    private Double duration;
    @Column(nullable = false)
    private String status;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;
}

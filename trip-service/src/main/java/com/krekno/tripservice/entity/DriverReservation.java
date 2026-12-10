package com.krekno.tripservice.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "driver_reservations")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class DriverReservation {
    @Id
    @Column(name = "driver_id")
    private UUID driverId;
    @Column(name = "trip_id", nullable = false)
    private UUID tripId;
    @Column(name = "offer_id", nullable = false)
    private UUID offerId;
    @Column(name = "reserved_until")
    private Instant reservedUntil;
}

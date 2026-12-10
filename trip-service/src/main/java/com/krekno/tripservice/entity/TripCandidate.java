package com.krekno.tripservice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(name = "trip_candidates", uniqueConstraints = @UniqueConstraint(columnNames = {"trip_id", "position"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class TripCandidate {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(name = "trip_id", nullable = false)
    private UUID tripId;
    @Column(name = "driver_id", nullable = false)
    private UUID driverId;
    @Column(nullable = false)
    private Integer position;
    @Column(nullable = false)
    private Double duration;
    @Column(nullable = false)
    @Builder.Default
    private Boolean attempted = false;
}

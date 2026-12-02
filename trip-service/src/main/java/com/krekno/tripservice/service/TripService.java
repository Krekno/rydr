
package com.krekno.tripservice.service;

import com.krekno.tripservice.dto.*;
import com.krekno.tripservice.dto.event.DriverStatusEvent;
import com.krekno.tripservice.dto.event.TripCompletedEvent;
import com.krekno.tripservice.dto.event.TripCreatedEvent;
import com.krekno.tripservice.entity.Trip;
import com.krekno.tripservice.entity.enums.DriverStatus;
import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.repository.TripRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Arrays;
import java.util.Objects;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class TripService {

    private final TripRepository tripRepository;
    private final FareCalculator fareCalculator;
    private final OsrmService osrmService;
    private final OutboxService outboxService;

    @Transactional
    public Trip createTrip(CreateTripRequest request, Jwt jwt) {
        String scope = jwt.getClaimAsString("scope");
        if (!hasRole(scope, "ROLE_USER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only users can request a trip");
        }

        OsrmResponse.Route route = osrmService.calculateRoute(
                request.pickupLatitude(),
                request.pickupLongitude(),
                request.destinationLatitude(),
                request.destinationLongitude()
        );

        BigDecimal fare = fareCalculator.calculate(
                route.distance(),
                route.duration()
        );

        Trip trip = Trip.builder()
                .customerId(getUserId(jwt))
                .driverId(null)
                .pickupLatitude(request.pickupLatitude())
                .pickupLongitude(request.pickupLongitude())
                .destinationLatitude(request.destinationLatitude())
                .destinationLongitude(request.destinationLongitude())
                .fare(fare)
                .status(TripStatus.REQUESTED)
                .build();

        trip = tripRepository.save(trip);

        TripCreatedEvent event = new TripCreatedEvent(
                UUID.randomUUID(),
                trip.getId(),
                trip.getCustomerId(),
                trip.getFare(),
                trip.getPickupLatitude(),
                trip.getPickupLongitude()
        );

        outboxService.saveEvent(
                trip.getId(),
                "TripCreated",
                "trip-created",
                event
        );

        return trip;
    }

    public Trip getTrip(UUID tripId, Jwt jwt) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Trip not found"));

        UUID userId = getUserId(jwt);
        if (!userId.equals(trip.getCustomerId()) && !userId.equals(trip.getDriverId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized to view this trip");
        }

        return trip;
    }

    @KafkaListener(topics = "driver-match", groupId = "DriverAssignment")
    @Transactional
    public void assignDriver(AssignDriverRequest request) {

        if (request == null || request.driverId() == null || request.tripId() == null) {
            log.warn("Ignoring invalid driver assignment: {}", request);
            return;
        }

        Trip trip = tripRepository.findById(request.tripId())
                .orElse(null);

        if (trip == null) {
            log.warn("Trip not found for driver assignment tripId={}", request.tripId());
            return;
        }

        if (trip.getStatus() != TripStatus.REQUESTED) {
            return;
        }

        trip.setDriverId(request.driverId());
        trip.setStatus(TripStatus.DRIVER_ASSIGNED);

        tripRepository.save(trip);

        publishDriverStatus(
                trip,
                DriverStatus.ON_TRIP,
                "DriverAssigned"
        );
    }

    @KafkaListener(
            topics = "trip-unmatched",
            groupId = "trip-service-unmatched",
            properties = {
                    "value.deserializer=org.apache.kafka.common.serialization.StringDeserializer"
            }
    )
    @Transactional
    public void markTripUnmatched(String rawTripId) {
        if (rawTripId == null || rawTripId.isBlank()) {
            log.warn("Ignoring empty trip-unmatched event");
            return;
        }
        String normalized = rawTripId.trim().replace("\"", "");
        UUID tripId;
        try {
            tripId = UUID.fromString(normalized);
        } catch (IllegalArgumentException e) {
            log.warn("Ignoring invalid tripId in trip-unmatched event: {}", rawTripId);
            return;
        }
        tripRepository.findById(tripId).ifPresent(trip -> {
            if (trip.getStatus() == TripStatus.REQUESTED) {
                trip.setStatus(TripStatus.NO_DRIVER_AVAILABLE);
            }
        });
    }

    @Transactional
    public Trip arriveAtPickup(UUID tripId, Jwt jwt) {

        UUID driverId = getUserId(jwt);

        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Trip not found"));

        if (trip.getStatus() != TripStatus.DRIVER_ASSIGNED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Trip is not awaiting driver arrival");
        }

        if (!driverId.equals(trip.getDriverId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the assigned driver can mark arrival");
        }

        trip.setStatus(TripStatus.DRIVER_ARRIVED);

        return trip;
    }

    @Transactional
    public Trip startTrip(UUID tripId, Jwt jwt) {

        UUID driverId = getUserId(jwt);

        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Trip not found"));

        if (trip.getStatus() != TripStatus.DRIVER_ARRIVED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Driver has not arrived");
        }

        if (!driverId.equals(trip.getDriverId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the assigned driver can start the trip");
        }

        trip.setStatus(TripStatus.IN_PROGRESS);
        trip.setStartedAt(Instant.now());

        return trip;
    }

    @Transactional
    public Trip cancelTrip(UUID tripId, Jwt jwt) {

        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Trip not found"));

        UUID userId = getUserId(jwt);

        String scope = jwt.getClaimAsString("scope");
        boolean customer = userId.equals(trip.getCustomerId()) && hasRole(scope, "ROLE_USER");
        boolean driver = userId.equals(trip.getDriverId()) && hasRole(scope, "ROLE_DRIVER");
        boolean authorized = customer || driver;

        if (!authorized) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized");
        }

        if (trip.getStatus() != TripStatus.REQUESTED &&
                trip.getStatus() != TripStatus.DRIVER_ASSIGNED &&
                trip.getStatus() != TripStatus.DRIVER_ARRIVED &&
                !(driver && trip.getStatus() == TripStatus.IN_PROGRESS)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Trip cannot be cancelled");
        }

        trip.setStatus(TripStatus.CANCELLED);
        trip.setCancelledAt(Instant.now());

        if (trip.getDriverId() != null) {
            publishDriverStatus(
                    trip,
                    DriverStatus.AVAILABLE,
                    "DriverStatusChanged"
            );
        }

        return trip;
    }

    private boolean hasRole(String scope, String role) {
        return scope != null && Arrays.asList(scope.split("\\s+")).contains(role);
    }

    @Transactional
    public Trip completeTrip(UUID tripId, Jwt jwt) {

        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Trip not found"));

        UUID driverId = getUserId(jwt);

        if (!driverId.equals(trip.getDriverId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the assigned driver can complete the trip");
        }

        if (trip.getStatus() != TripStatus.IN_PROGRESS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Trip is not in progress");
        }

        trip.setStatus(TripStatus.COMPLETED);
        trip.setCompletedAt(Instant.now());

        publishDriverStatus(
                trip,
                DriverStatus.AVAILABLE,
                "DriverStatusChanged"
        );

        outboxService.saveEvent(
                trip.getId(),
                "TripCompleted",
                "trip-completed",
                new TripCompletedEvent(
                        UUID.randomUUID(),
                        trip.getId(),
                        trip.getCustomerId(),
                        trip.getFare()
                )
        );

        return trip;
    }

    private UUID getUserId(Jwt jwt) {
        return UUID.fromString(
                Objects.requireNonNull(jwt.getSubject())
        );
    }

    private void publishDriverStatus(
            Trip trip,
            DriverStatus status,
            String eventType
    ) {

        DriverStatusEvent event = new DriverStatusEvent(
                UUID.randomUUID(),
                trip.getDriverId(),
                trip.getId(),
                status
        );

        outboxService.saveEvent(
                trip.getId(),
                eventType,
                "driver-status",
                event
        );
    }
}

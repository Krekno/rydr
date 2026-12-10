
package com.krekno.tripservice.service;

import com.krekno.tripservice.client.UserClient;
import com.krekno.tripservice.dto.*;
import com.krekno.tripservice.dto.event.DriverStatusEvent;
import com.krekno.tripservice.dto.event.TripCompletedEvent;
import com.krekno.tripservice.dto.event.TripCreatedEvent;
import com.krekno.tripservice.entity.Trip;
import feign.FeignException;
import com.krekno.tripservice.entity.enums.DriverStatus;
import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.repository.TripCandidateRepository;
import com.krekno.tripservice.repository.TripRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class TripService {

    private final TripRepository tripRepository;
    private final TripCandidateRepository candidateRepository;
    private final FareCalculator fareCalculator;
    private final OsrmService osrmService;
    private final OutboxService outboxService;
    private final DriverOfferService driverOfferService;
    private final TripNotificationPublisher tripNotificationPublisher;
    private final UserClient userClient;

    @Value("${matching.rematch-max-attempts:3}")
    private int rematchMaxAttempts;

    @Value("${internal.api-key:change-me}")
    private String internalApiKey;

    @Transactional
    public Trip createTrip(CreateTripRequest request, Jwt jwt) {
        String scope = jwt.getClaimAsString("scope");
        // A driver is also a person and must still be able to book a ride as a customer.
        if (!hasRole(scope, "ROLE_USER") && !hasRole(scope, "ROLE_DRIVER")) {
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

    public TripEstimateResponse estimate(CreateTripRequest request, Jwt jwt) {
        String scope = jwt.getClaimAsString("scope");
        if (!hasRole(scope, "ROLE_USER") && !hasRole(scope, "ROLE_DRIVER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only users can request a trip");
        }

        OsrmResponse.Route route = osrmService.calculateRoute(
                request.pickupLatitude(),
                request.pickupLongitude(),
                request.destinationLatitude(),
                request.destinationLongitude()
        );

        return new TripEstimateResponse(
                route.distance(),
                route.duration(),
                fareCalculator.calculate(route.distance(), route.duration()),
                "TRY"
        );
    }

    public TripRouteResponse calculateRoute(CreateTripRequest request, Jwt jwt) {
        String scope = jwt.getClaimAsString("scope");
        if (!hasRole(scope, "ROLE_USER") && !hasRole(scope, "ROLE_DRIVER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only users can calculate a route");
        }

        try {
            OsrmResponse.Route route = osrmService.calculateRouteWithGeometry(
                    request.pickupLatitude(),
                    request.pickupLongitude(),
                    request.destinationLatitude(),
                    request.destinationLongitude()
            );

            return new TripRouteResponse(route.distance(), route.duration(), route.geometry());
        } catch (FeignException | IllegalStateException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to calculate route");
        }
    }

    public RiderSummary getRiderSummary(UUID tripId, Jwt jwt) {
        UUID userId = getUserId(jwt);
        String scope = jwt.getClaimAsString("scope");
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Trip not found"));

        if (!hasRole(scope, "ROLE_DRIVER") || !userId.equals(trip.getDriverId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the assigned driver can view the rider");
        }

        try {
            UserSummary user = userClient.getUser(trip.getCustomerId(), internalApiKey);
            if (user == null) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to load rider profile");
            }
            return new RiderSummary(user.id(), user.firstName(), user.lastName(),
                    user.countryCode(), user.phoneNumber());
        } catch (FeignException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to load rider profile");
        }
    }

    public TripResponse getActiveTrip(Jwt jwt) {
        UUID userId = getUserId(jwt);
        String scope = jwt.getClaimAsString("scope");

        Set<TripStatus> customerStatuses = Set.of(
                TripStatus.REQUESTED,
                TripStatus.DRIVER_ASSIGNED,
                TripStatus.DRIVER_ARRIVED,
                TripStatus.IN_PROGRESS
        );
        Set<TripStatus> driverStatuses = Set.of(
                TripStatus.DRIVER_ASSIGNED,
                TripStatus.DRIVER_ARRIVED,
                TripStatus.IN_PROGRESS
        );

        Optional<Trip> active;
        if (hasRole(scope, "ROLE_DRIVER")) {
            active = tripRepository.findFirstByDriverIdAndStatusInOrderByCreatedAtDesc(userId, driverStatuses);
            if (active.isEmpty()) {
                active = tripRepository.findFirstByCustomerIdAndStatusInOrderByCreatedAtDesc(userId, customerStatuses);
            }
        } else {
            active = tripRepository.findFirstByCustomerIdAndStatusInOrderByCreatedAtDesc(userId, customerStatuses);
        }

        return active.map(TripResponse::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No active trip"));
    }

    public PageResponse<TripResponse> getCustomerHistory(Jwt jwt, Pageable pageable) {
        String scope = jwt.getClaimAsString("scope");
        if (!hasRole(scope, "ROLE_USER") && !hasRole(scope, "ROLE_DRIVER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only users can view their trip history");
        }

        return PageResponse.from(tripRepository
                .findByCustomerIdOrderByCreatedAtDesc(getUserId(jwt), pageable)
                .map(TripResponse::from));
    }

    public PageResponse<TripResponse> getDriverHistory(Jwt jwt, Pageable pageable) {
        if (!hasRole(jwt.getClaimAsString("scope"), "ROLE_DRIVER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Driver role required");
        }

        return PageResponse.from(tripRepository
                .findByDriverIdOrderByCreatedAtDesc(getUserId(jwt), pageable)
                .map(TripResponse::from));
    }

    @Transactional
    public void retryMatching(UUID tripId) {
        Trip trip = tripRepository.findByIdForUpdate(tripId).orElse(null);
        if (trip == null || trip.getStatus() != TripStatus.NO_DRIVER_AVAILABLE) {
            return;
        }
        int attempts = trip.getRematchAttempts() == null ? 0 : trip.getRematchAttempts();
        if (attempts >= rematchMaxAttempts) {
            return;
        }

        candidateRepository.deleteByTripId(tripId);
        trip.setCandidateIndex(0);
        trip.setRematchAttempts(attempts + 1);
        trip.setLastRematchAt(Instant.now());
        trip.setStatus(TripStatus.REQUESTED);
        tripRepository.save(trip);

        outboxService.saveEvent(
                trip.getId(),
                "TripCreated",
                "trip-created",
                new TripCreatedEvent(
                        UUID.randomUUID(),
                        trip.getId(),
                        trip.getCustomerId(),
                        trip.getFare(),
                        trip.getPickupLatitude(),
                        trip.getPickupLongitude()
                )
        );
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
        tripNotificationPublisher.publish(trip, "DRIVER_ARRIVED");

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
        tripNotificationPublisher.publish(trip, "STARTED");

        return trip;
    }

    @Transactional
    public Trip cancelTrip(UUID tripId, Jwt jwt) {

        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Trip not found"));

        UUID userId = getUserId(jwt);

        String scope = jwt.getClaimAsString("scope");
        boolean customer = userId.equals(trip.getCustomerId())
                && (hasRole(scope, "ROLE_USER") || hasRole(scope, "ROLE_DRIVER"));
        boolean driver = userId.equals(trip.getDriverId()) && hasRole(scope, "ROLE_DRIVER");
        boolean authorized = customer || driver;

        if (!authorized) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized");
        }

        if (trip.getStatus() != TripStatus.REQUESTED &&
                trip.getStatus() != TripStatus.NO_DRIVER_AVAILABLE &&
                trip.getStatus() != TripStatus.DRIVER_ASSIGNED &&
                trip.getStatus() != TripStatus.DRIVER_ARRIVED &&
                !(driver && trip.getStatus() == TripStatus.IN_PROGRESS)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Trip cannot be cancelled");
        }

        trip.setStatus(TripStatus.CANCELLED);
        trip.setCancelledAt(Instant.now());
        driverOfferService.cancelPendingForTrip(trip.getId());

        if (trip.getDriverId() != null) {
            driverOfferService.releaseForTrip(trip.getId(), trip.getDriverId());
            publishDriverStatus(
                    trip,
                    DriverStatus.AVAILABLE,
                    "DriverStatusChanged"
            );
        }
        tripNotificationPublisher.publish(trip, "CANCELLED");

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
        driverOfferService.releaseForTrip(trip.getId(), trip.getDriverId());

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
        tripNotificationPublisher.publish(trip, "COMPLETED");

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

        UUID partitionKey = trip.getDriverId() != null ? trip.getDriverId() : trip.getId();
        outboxService.saveEvent(
                partitionKey,
                eventType,
                "driver-status",
                event
        );
    }
}

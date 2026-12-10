package com.krekno.tripservice.service;

import com.krekno.tripservice.client.UserClient;
import com.krekno.tripservice.dto.CreateTripRequest;
import com.krekno.tripservice.dto.OsrmResponse;
import com.krekno.tripservice.dto.UserSummary;
import com.krekno.tripservice.entity.Trip;
import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.repository.TripRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TripServiceTest {
    private static final UUID USER_ID = UUID.randomUUID();

    @Mock TripRepository repository;
    @Mock com.krekno.tripservice.repository.TripCandidateRepository candidateRepository;
    @Mock FareCalculator fareCalculator;
    @Mock OsrmService osrmService;
    @Mock OutboxService outboxService;
    @Mock DriverOfferService driverOfferService;
    @Mock TripNotificationPublisher tripNotificationPublisher;
    @Mock UserClient userClient;
    @InjectMocks TripService service;

    private Jwt jwt(UUID userId, String scope) {
        return Jwt.withTokenValue("token").header("alg", "none").subject(userId.toString()).claim("scope", scope).build();
    }

    @Test
    void createsRequestedTripAndOutboxesCreatedEvent() {
        UUID customer = UUID.randomUUID();
        when(osrmService.calculateRoute(41.0, 29.0, 40.0, 28.0)).thenReturn(new OsrmResponse.Route(2_000, 600));
        when(fareCalculator.calculate(2_000, 600)).thenReturn(new java.math.BigDecimal("87.00"));
        when(repository.save(any())).thenAnswer(invocation -> {
            Trip trip = invocation.getArgument(0);
            trip.setId(UUID.randomUUID());
            return trip;
        });

        Trip trip = service.createTrip(new CreateTripRequest(41.0, 29.0, 40.0, 28.0), jwt(customer, "ROLE_USER"));

        assertEquals(customer, trip.getCustomerId());
        assertEquals(TripStatus.REQUESTED, trip.getStatus());
        assertEquals(new java.math.BigDecimal("87.00"), trip.getFare());
        verify(outboxService).saveEvent(eq(trip.getId()), eq("TripCreated"), eq("trip-created"), any());
    }

    @Test
    void estimateReturnsRouteAndFareWithoutPersisting() {
        when(osrmService.calculateRoute(41.0, 29.0, 40.0, 28.0))
                .thenReturn(new OsrmResponse.Route(2_000, 600));
        when(fareCalculator.calculate(2_000, 600)).thenReturn(new java.math.BigDecimal("87.00"));

        com.krekno.tripservice.dto.TripEstimateResponse estimate = service.estimate(
                new CreateTripRequest(41.0, 29.0, 40.0, 28.0), jwt(UUID.randomUUID(), "ROLE_USER"));

        assertEquals(2_000, estimate.distanceMeters());
        assertEquals(600, estimate.durationSeconds());
        assertEquals(new java.math.BigDecimal("87.00"), estimate.fare());
        assertEquals("TRY", estimate.currency());
        verify(repository, never()).save(any());
        verifyNoInteractions(outboxService);
    }

    @Test
    void estimateRejectsUnauthorizedRole() {
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.estimate(new CreateTripRequest(0.0, 0.0, 1.0, 1.0), jwt(UUID.randomUUID(), "ROLE_ADMIN"))).getStatusCode());
        verifyNoInteractions(osrmService, fareCalculator);
    }

    @Test
    void customerHistoryIsPagedFromTheRepository() {
        UUID customer = UUID.randomUUID();
        Trip trip = Trip.builder().id(UUID.randomUUID()).customerId(customer)
                .status(TripStatus.COMPLETED).build();
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(0, 20);
        when(repository.findByCustomerIdOrderByCreatedAtDesc(customer, pageable))
                .thenReturn(new org.springframework.data.domain.PageImpl<>(List.of(trip), pageable, 1));

        var response = service.getCustomerHistory(jwt(customer, "ROLE_USER"), pageable);

        assertEquals(1, response.content().size());
        assertEquals(1, response.totalElements());
        assertEquals(trip.getId(), response.content().getFirst().id());
    }

    @Test
    void driverHistoryRequiresDriverRole() {
        UUID userId = UUID.randomUUID();
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.getDriverHistory(jwt(userId, "ROLE_USER"),
                        org.springframework.data.domain.PageRequest.of(0, 20))).getStatusCode());
    }

    @Test
    void driverHistoryIsPagedFromTheRepository() {
        UUID driver = UUID.randomUUID();
        Trip trip = Trip.builder().id(UUID.randomUUID()).driverId(driver)
                .status(TripStatus.COMPLETED).build();
        var pageable = org.springframework.data.domain.PageRequest.of(0, 20);
        when(repository.findByDriverIdOrderByCreatedAtDesc(driver, pageable))
                .thenReturn(new org.springframework.data.domain.PageImpl<>(List.of(trip), pageable, 1));

        var response = service.getDriverHistory(jwt(driver, "ROLE_DRIVER"), pageable);

        assertEquals(1, response.content().size());
        assertEquals(trip.getId(), response.content().getFirst().id());
    }

    @Test
    void retryMatchingResetsCandidatesAndReEmitsTripCreated() {
        org.springframework.test.util.ReflectionTestUtils.setField(service, "rematchMaxAttempts", 3);
        UUID tripId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(USER_ID)
                .status(TripStatus.NO_DRIVER_AVAILABLE)
                .candidateIndex(2).rematchAttempts(1)
                .pickupLatitude(41.0).pickupLongitude(29.0).build();
        when(repository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));

        service.retryMatching(tripId);

        assertEquals(TripStatus.REQUESTED, trip.getStatus());
        assertEquals(0, trip.getCandidateIndex());
        assertEquals(2, trip.getRematchAttempts());
        verify(candidateRepository).deleteByTripId(tripId);
        verify(repository).save(trip);
        verify(outboxService).saveEvent(eq(tripId), eq("TripCreated"), eq("trip-created"), any());
    }

    @Test
    void retryMatchingStopsAtTheAttemptCap() {
        org.springframework.test.util.ReflectionTestUtils.setField(service, "rematchMaxAttempts", 3);
        UUID tripId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(USER_ID)
                .status(TripStatus.NO_DRIVER_AVAILABLE).rematchAttempts(3).build();
        when(repository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));

        service.retryMatching(tripId);

        verify(candidateRepository, never()).deleteByTripId(any());
        verify(repository, never()).save(any());
        verifyNoInteractions(outboxService);
    }

    @Test
    void retryMatchingIgnoresTripsThatAreNotNoDriverAvailable() {
        UUID tripId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).status(TripStatus.COMPLETED).build();
        when(repository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));

        service.retryMatching(tripId);

        verify(candidateRepository, never()).deleteByTripId(any());
        verify(repository, never()).save(any());
    }

    @Test
    void onlyUsersOrDriversCanCreateTrips() {
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.createTrip(new CreateTripRequest(0.0, 0.0, 1.0, 1.0), jwt(UUID.randomUUID(), "ROLE_ADMIN"))).getStatusCode());
        verifyNoInteractions(osrmService, fareCalculator, repository, outboxService);
    }

    @Test
    void driversCanCreateTripsAsCustomers() {
        UUID customer = UUID.randomUUID();
        when(osrmService.calculateRoute(41.0, 29.0, 40.0, 28.0)).thenReturn(new OsrmResponse.Route(2_000, 600));
        when(fareCalculator.calculate(2_000, 600)).thenReturn(new java.math.BigDecimal("87.00"));
        when(repository.save(any())).thenAnswer(invocation -> {
            Trip trip = invocation.getArgument(0);
            trip.setId(UUID.randomUUID());
            return trip;
        });

        Trip trip = service.createTrip(new CreateTripRequest(41.0, 29.0, 40.0, 28.0), jwt(customer, "ROLE_DRIVER"));

        assertEquals(customer, trip.getCustomerId());
        assertEquals(TripStatus.REQUESTED, trip.getStatus());
    }

    @Test
    void routeReturnsGeometryAndDistance() {
        UUID customer = UUID.randomUUID();
        OsrmResponse.Geometry geometry = new OsrmResponse.Geometry("LineString",
                List.of(List.of(29.0, 41.0), List.of(29.1, 41.1)));
        when(osrmService.calculateRouteWithGeometry(41.0, 29.0, 40.0, 28.0))
                .thenReturn(new OsrmResponse.Route(2_000, 600, geometry));

        var route = service.calculateRoute(
                new CreateTripRequest(41.0, 29.0, 40.0, 28.0), jwt(customer, "ROLE_USER"));

        assertEquals(2_000, route.distanceMeters());
        assertEquals(600, route.durationSeconds());
        assertEquals("LineString", route.geometry().type());
        assertEquals(2, route.geometry().coordinates().size());
    }

    @Test
    void routeMapsOsrmFailureToBadGateway() {
        UUID customer = UUID.randomUUID();
        when(osrmService.calculateRouteWithGeometry(41.0, 29.0, 40.0, 28.0))
                .thenThrow(new IllegalStateException("Unable to calculate route"));

        assertEquals(HttpStatus.BAD_GATEWAY, assertThrows(ResponseStatusException.class,
                () -> service.calculateRoute(
                        new CreateTripRequest(41.0, 29.0, 40.0, 28.0), jwt(customer, "ROLE_USER")))
                .getStatusCode());
    }

    @Test
    void activeTripForCustomerReturnsLatestNonTerminalTrip() {
        UUID customer = UUID.randomUUID();
        Trip trip = Trip.builder().id(UUID.randomUUID()).customerId(customer)
                .status(TripStatus.DRIVER_ASSIGNED).build();
        when(repository.findFirstByCustomerIdAndStatusInOrderByCreatedAtDesc(eq(customer), any()))
                .thenReturn(Optional.of(trip));

        var active = service.getActiveTrip(jwt(customer, "ROLE_USER"));

        assertEquals(trip.getId(), active.id());
        assertEquals(TripStatus.DRIVER_ASSIGNED, active.status());
    }

    @Test
    void activeTripReturnsNotFoundWhenNoneExists() {
        UUID customer = UUID.randomUUID();
        when(repository.findFirstByCustomerIdAndStatusInOrderByCreatedAtDesc(eq(customer), any()))
                .thenReturn(Optional.empty());

        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.getActiveTrip(jwt(customer, "ROLE_USER"))).getStatusCode());
    }

    @Test
    void riderSummaryReturnsProfileForAssignedDriver() {
        org.springframework.test.util.ReflectionTestUtils.setField(service, "internalApiKey", "change-me");
        UUID tripId = UUID.randomUUID();
        UUID customer = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(customer).driverId(USER_ID)
                .status(TripStatus.DRIVER_ASSIGNED).build();
        when(repository.findById(tripId)).thenReturn(Optional.of(trip));
        when(userClient.getUser(customer, "change-me"))
                .thenReturn(new UserSummary(customer, "Ada", "Lovelace", "+90", "5551234567"));

        var summary = service.getRiderSummary(tripId, jwt(USER_ID, "ROLE_DRIVER"));

        assertEquals(customer, summary.id());
        assertEquals("Ada", summary.firstName());
        assertEquals("+90", summary.countryCode());
        assertEquals("5551234567", summary.phoneNumber());
    }

    @Test
    void riderSummaryRejectsUnassignedDriverAndCustomer() {
        UUID tripId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(UUID.randomUUID()).driverId(USER_ID)
                .status(TripStatus.DRIVER_ASSIGNED).build();
        when(repository.findById(tripId)).thenReturn(Optional.of(trip));

        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.getRiderSummary(tripId, jwt(UUID.randomUUID(), "ROLE_DRIVER"))).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.getRiderSummary(tripId, jwt(USER_ID, "ROLE_USER"))).getStatusCode());
        verifyNoInteractions(userClient);
    }

    @Test
    void riderSummaryMapsUpstreamFailureToBadGateway() {
        org.springframework.test.util.ReflectionTestUtils.setField(service, "internalApiKey", "change-me");
        UUID tripId = UUID.randomUUID();
        UUID customer = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(customer).driverId(USER_ID)
                .status(TripStatus.DRIVER_ASSIGNED).build();
        when(repository.findById(tripId)).thenReturn(Optional.of(trip));
        when(userClient.getUser(customer, "change-me")).thenThrow(mock(feign.FeignException.class));

        assertEquals(HttpStatus.BAD_GATEWAY, assertThrows(ResponseStatusException.class,
                () -> service.getRiderSummary(tripId, jwt(USER_ID, "ROLE_DRIVER"))).getStatusCode());
    }

    @Test
    void cancelTrip_withoutDriverCancelsPendingOffersOnly() {
        UUID tripId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(USER_ID).status(TripStatus.REQUESTED).build();
        when(repository.findById(tripId)).thenReturn(Optional.of(trip));

        Trip cancelled = service.cancelTrip(tripId, jwt(USER_ID, "ROLE_USER"));

        assertEquals(TripStatus.CANCELLED, cancelled.getStatus());
        assertNotNull(cancelled.getCancelledAt());
        verify(driverOfferService).cancelPendingForTrip(tripId);
        verify(driverOfferService, never()).releaseForTrip(any(), any());
        verifyNoInteractions(outboxService);
    }

    @Test
    void cancelTrip_withDriverReleasesReservationAndPublishesAvailable() {
        UUID tripId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(UUID.randomUUID()).driverId(USER_ID)
                .status(TripStatus.DRIVER_ASSIGNED).build();
        when(repository.findById(tripId)).thenReturn(Optional.of(trip));

        service.cancelTrip(tripId, jwt(USER_ID, "ROLE_DRIVER"));

        verify(driverOfferService).cancelPendingForTrip(tripId);
        verify(driverOfferService).releaseForTrip(tripId, USER_ID);
        // driver-status events are partitioned by driverId, not tripId, so one driver's
        // status updates stay ordered across all their trips.
        verify(outboxService).saveEvent(eq(USER_ID), eq("DriverStatusChanged"), eq("driver-status"), any());
        verify(tripNotificationPublisher).publish(trip, "CANCELLED");
    }

    @Test
    void cancelTrip_whenNoDriverAvailableCanBeCancelled() {
        UUID tripId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(USER_ID).status(TripStatus.NO_DRIVER_AVAILABLE).build();
        when(repository.findById(tripId)).thenReturn(Optional.of(trip));

        Trip cancelled = service.cancelTrip(tripId, jwt(USER_ID, "ROLE_USER"));

        assertEquals(TripStatus.CANCELLED, cancelled.getStatus());
        verify(driverOfferService).cancelPendingForTrip(tripId);
    }

    @Test
    void cancelTrip_byStrangerIsForbiddenAndKeepsOffers() {
        UUID tripId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(UUID.randomUUID()).status(TripStatus.REQUESTED).build();
        when(repository.findById(tripId)).thenReturn(Optional.of(trip));

        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.cancelTrip(tripId, jwt(USER_ID, "ROLE_USER"))).getStatusCode());

        verifyNoInteractions(driverOfferService, outboxService);
    }

    @Test
    void completeTrip_releasesReservationAndPublishesCompletedEvents() {
        UUID tripId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(UUID.randomUUID()).driverId(USER_ID)
                .status(TripStatus.IN_PROGRESS).fare(new java.math.BigDecimal("42.50")).build();
        when(repository.findById(tripId)).thenReturn(Optional.of(trip));

        Trip completed = service.completeTrip(tripId, jwt(USER_ID, "ROLE_DRIVER"));

        assertEquals(TripStatus.COMPLETED, completed.getStatus());
        assertNotNull(completed.getCompletedAt());
        verify(driverOfferService).releaseForTrip(tripId, USER_ID);
        verify(outboxService).saveEvent(eq(USER_ID), eq("DriverStatusChanged"), eq("driver-status"), any());
        verify(outboxService).saveEvent(eq(tripId), eq("TripCompleted"), eq("trip-completed"), any());
        verify(tripNotificationPublisher).publish(trip, "COMPLETED");
    }

    @Test
    void arrivalAndStartRequireAssignedDriverAndCorrectStatus() {
        UUID tripId = UUID.randomUUID(), driverId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).driverId(driverId).status(TripStatus.DRIVER_ASSIGNED).build();
        when(repository.findById(tripId)).thenReturn(Optional.of(trip));

        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.arriveAtPickup(tripId, jwt(UUID.randomUUID(), "ROLE_DRIVER"))).getStatusCode());
        assertEquals(TripStatus.DRIVER_ASSIGNED, trip.getStatus());
        assertEquals(TripStatus.DRIVER_ARRIVED, service.arriveAtPickup(tripId, jwt(driverId, "ROLE_DRIVER")).getStatus());
        Trip started = service.startTrip(tripId, jwt(driverId, "ROLE_DRIVER"));
        assertEquals(TripStatus.IN_PROGRESS, started.getStatus());
        assertNotNull(started.getStartedAt());
    }
}

package com.krekno.tripservice.service;

import com.krekno.tripservice.dto.AssignDriverRequest;
import com.krekno.tripservice.dto.CreateTripRequest;
import com.krekno.tripservice.dto.OsrmResponse;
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

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TripServiceTest {
    @Mock TripRepository repository;
    @Mock FareCalculator fareCalculator;
    @Mock OsrmService osrmService;
    @Mock OutboxService outboxService;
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
    void onlyUsersCanCreateTrips() {
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.createTrip(new CreateTripRequest(0.0, 0.0, 1.0, 1.0), jwt(UUID.randomUUID(), "ROLE_DRIVER"))).getStatusCode());
        verifyNoInteractions(osrmService, fareCalculator, repository, outboxService);
    }

    @Test
    void assignsDriverOnlyToRequestedTrip() {
        UUID tripId = UUID.randomUUID(), driverId = UUID.randomUUID();
        Trip trip = Trip.builder().id(tripId).customerId(UUID.randomUUID()).status(TripStatus.REQUESTED).build();
        when(repository.findById(tripId)).thenReturn(Optional.of(trip));

        service.assignDriver(new AssignDriverRequest(tripId, driverId, 100.0));
        assertEquals(driverId, trip.getDriverId());
        assertEquals(TripStatus.DRIVER_ASSIGNED, trip.getStatus());
        verify(repository).save(trip);
        verify(outboxService).saveEvent(eq(tripId), eq("DriverAssigned"), eq("driver-status"), any());

        trip.setStatus(TripStatus.CANCELLED);
        service.assignDriver(new AssignDriverRequest(tripId, UUID.randomUUID(), 50.0));
        verify(repository, times(1)).save(trip);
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

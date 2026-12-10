package com.krekno.ratingservice.service;

import com.krekno.ratingservice.client.TripClient;
import com.krekno.ratingservice.client.TripSummary;
import com.krekno.ratingservice.dto.event.RatingChangedEvent;
import com.krekno.ratingservice.entity.Rating;
import com.krekno.ratingservice.entity.dto.CreateRatingRequest;
import com.krekno.ratingservice.entity.dto.UpdateRatingRequest;
import com.krekno.ratingservice.exception.RatingNotFoundException;
import com.krekno.ratingservice.repository.RatingRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RatingServiceTest {
    @Mock RatingRepository repository;
    @Mock TripClient tripClient;
    @Mock ApplicationEventPublisher eventPublisher;
    @InjectMocks RatingService service;

    private Jwt jwt(UUID userId, String scope) {
        return Jwt.withTokenValue("token").header("alg", "none").subject(userId.toString()).claim("scope", scope).build();
    }

    private void stubCompletedTrip(UUID tripId, UUID customerId, UUID driverId) {
        when(tripClient.getTrip(tripId, "token"))
                .thenReturn(new TripSummary(tripId, customerId, driverId, "COMPLETED"));
    }

    @Test
    void createsRatingForAuthenticatedUser() {
        UUID customer = UUID.randomUUID(), driver = UUID.randomUUID(), trip = UUID.randomUUID();
        stubCompletedTrip(trip, customer, driver);
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(repository.getMeanScore(driver)).thenReturn(4.5);
        when(repository.countByDriverId(driver)).thenReturn(10L);

        Rating saved = service.createRating(new CreateRatingRequest(trip, driver, 5, "Great"), jwt(customer, "ROLE_USER"));

        assertEquals(customer, saved.getCustomerId());
        assertEquals(driver, saved.getDriverId());
        assertEquals(trip, saved.getTripId());
        assertEquals(5, saved.getScore());

        ArgumentCaptor<RatingChangedEvent> eventCaptor = ArgumentCaptor.forClass(RatingChangedEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertEquals(driver, eventCaptor.getValue().driverId());
        assertEquals(4.5, eventCaptor.getValue().average());
        assertEquals(10, eventCaptor.getValue().count());
    }

    @Test
    void driverCanRateATripTheyTookAsCustomer() {
        UUID customer = UUID.randomUUID(), driver = UUID.randomUUID(), trip = UUID.randomUUID();
        stubCompletedTrip(trip, customer, driver);
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        Rating saved = service.createRating(new CreateRatingRequest(trip, driver, 5, null),
                jwt(customer, "ROLE_DRIVER"));

        assertEquals(customer, saved.getCustomerId());
        assertEquals(driver, saved.getDriverId());
    }

    @Test
    void rejectsRatingWhenTripBelongsToAnotherCustomer() {
        UUID customer = UUID.randomUUID(), driver = UUID.randomUUID(), trip = UUID.randomUUID();
        stubCompletedTrip(trip, UUID.randomUUID(), driver);

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.createRating(new CreateRatingRequest(trip, driver, 5, null), jwt(customer, "ROLE_USER")));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsRatingForTripThatIsNotCompleted() {
        UUID customer = UUID.randomUUID(), driver = UUID.randomUUID(), trip = UUID.randomUUID();
        when(tripClient.getTrip(trip, "token"))
                .thenReturn(new TripSummary(trip, customer, driver, "IN_PROGRESS"));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.createRating(new CreateRatingRequest(trip, driver, 5, null), jwt(customer, "ROLE_USER")));

        assertEquals(HttpStatus.CONFLICT, error.getStatusCode());
        verify(repository, never()).save(any());
    }

    @Test
    void rejectsRatingWhenDriverDoesNotMatchTrip() {
        UUID customer = UUID.randomUUID(), trip = UUID.randomUUID();
        stubCompletedTrip(trip, customer, UUID.randomUUID());

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.createRating(new CreateRatingRequest(trip, UUID.randomUUID(), 5, null), jwt(customer, "ROLE_USER")));

        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        verify(repository, never()).save(any());
    }

    @Test
    void mapsMissingTripToNotFound() {
        UUID customer = UUID.randomUUID(), trip = UUID.randomUUID();
        when(tripClient.getTrip(trip, "token")).thenThrow(new HttpClientErrorException(HttpStatus.NOT_FOUND));

        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.createRating(new CreateRatingRequest(trip, UUID.randomUUID(), 5, null), jwt(customer, "ROLE_USER"))).getStatusCode());
    }

    @Test
    void mapsTripServiceTransportFailureToBadGateway() {
        UUID customer = UUID.randomUUID(), trip = UUID.randomUUID();
        when(tripClient.getTrip(trip, "token")).thenThrow(new ResourceAccessException("trip-service down"));

        assertEquals(HttpStatus.BAD_GATEWAY, assertThrows(ResponseStatusException.class,
                () -> service.createRating(new CreateRatingRequest(trip, UUID.randomUUID(), 5, null), jwt(customer, "ROLE_USER"))).getStatusCode());
    }

    @Test
    void rejectsUnauthorizedRoleAndDuplicateTripRating() {
        UUID trip = UUID.randomUUID();
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.createRating(new CreateRatingRequest(trip, UUID.randomUUID(), 4, null), jwt(UUID.randomUUID(), "ROLE_ADMIN"))).getStatusCode());

        UUID customer = UUID.randomUUID();
        UUID driver = UUID.randomUUID();
        when(repository.existsByTripId(trip)).thenReturn(true);
        stubCompletedTrip(trip, customer, driver);
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.createRating(new CreateRatingRequest(trip, driver, 4, null), jwt(customer, "ROLE_USER"))).getStatusCode());
        verify(repository, never()).save(any());
    }

    @Test
    void updatesAndDeletesOnlyOwnedRating() {
        UUID owner = UUID.randomUUID(), ratingId = UUID.randomUUID();
        Rating rating = Rating.builder().id(ratingId).customerId(owner).driverId(UUID.randomUUID()).tripId(UUID.randomUUID()).score(2).build();
        when(repository.findById(ratingId)).thenReturn(Optional.of(rating));
        when(repository.save(rating)).thenReturn(rating);

        Rating updated = service.updateRating(new UpdateRatingRequest(ratingId, 5, "Updated"), jwt(owner, "ROLE_USER"));
        assertEquals(5, updated.getScore());
        assertEquals("Updated", updated.getComment());
        service.deleteRating(ratingId, jwt(owner, "ROLE_USER"));

        UUID stranger = UUID.randomUUID();
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.updateRating(new UpdateRatingRequest(ratingId, 1, null), jwt(stranger, "ROLE_USER"))).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.deleteRating(ratingId, jwt(stranger, "ROLE_USER"))).getStatusCode());
        verify(repository, times(1)).delete(rating);
    }

    @Test
    void missingRatingRaisesNotFound() {
        UUID id = UUID.randomUUID();
        when(repository.findById(id)).thenReturn(Optional.empty());
        assertThrows(RatingNotFoundException.class, () -> service.getRatingById(id));
    }

    @Test
    void delegatesRatingQueries() {
        UUID customer = UUID.randomUUID(), driver = UUID.randomUUID();
        when(repository.findAllByCustomerId(customer)).thenReturn(List.of());
        when(repository.findAllByDriverId(driver)).thenReturn(List.of());
        when(repository.getMeanScore(driver)).thenReturn(4.5);
        assertTrue(service.getAllRatingsByCustomerId(jwt(customer, "ROLE_USER")).isEmpty());
        assertTrue(service.getAllRatingsByDriverId(driver).isEmpty());
        assertEquals(4.5, service.getMeanScore(driver));
    }

    @Test
    void createRequiresAUserScope() {
        UUID trip = UUID.randomUUID();
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.createRating(new CreateRatingRequest(trip, UUID.randomUUID(), 4, null),
                        jwt(UUID.randomUUID(), null))).getStatusCode());
        verify(repository, never()).save(any());
    }

    @Test
    void updateAndDeleteMissingRatingRaiseNotFound() {
        UUID id = UUID.randomUUID();
        when(repository.findById(id)).thenReturn(Optional.empty());

        assertThrows(RatingNotFoundException.class,
                () -> service.updateRating(new UpdateRatingRequest(id, 3, null), jwt(UUID.randomUUID(), "ROLE_USER")));
        assertThrows(RatingNotFoundException.class,
                () -> service.deleteRating(id, jwt(UUID.randomUUID(), "ROLE_USER")));
        verify(repository, never()).delete(any());
    }

    @Test
    void getRatingByIdReturnsStoredRating() {
        UUID id = UUID.randomUUID();
        Rating rating = Rating.builder().id(id).customerId(UUID.randomUUID()).score(4).build();
        when(repository.findById(id)).thenReturn(Optional.of(rating));

        assertSame(rating, service.getRatingById(id));
    }
}

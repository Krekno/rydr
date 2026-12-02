package com.krekno.ratingservice.service;

import com.krekno.ratingservice.entity.Rating;
import com.krekno.ratingservice.entity.dto.CreateRatingRequest;
import com.krekno.ratingservice.entity.dto.UpdateRatingRequest;
import com.krekno.ratingservice.exception.RatingNotFoundException;
import com.krekno.ratingservice.repository.RatingRepository;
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
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RatingServiceTest {
    @Mock RatingRepository repository;
    @InjectMocks RatingService service;

    private Jwt jwt(UUID userId, String scope) {
        return Jwt.withTokenValue("token").header("alg", "none").subject(userId.toString()).claim("scope", scope).build();
    }

    @Test
    void createsRatingForAuthenticatedUser() {
        UUID customer = UUID.randomUUID(), driver = UUID.randomUUID(), trip = UUID.randomUUID();
        when(repository.existsByTripId(trip)).thenReturn(false);
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        Rating saved = service.createRating(new CreateRatingRequest(trip, driver, 5, "Great"), jwt(customer, "ROLE_USER"));

        assertEquals(customer, saved.getCustomerId());
        assertEquals(driver, saved.getDriverId());
        assertEquals(trip, saved.getTripId());
        assertEquals(5, saved.getScore());
    }

    @Test
    void rejectsNonUserAndDuplicateTripRating() {
        UUID trip = UUID.randomUUID();
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> service.createRating(new CreateRatingRequest(trip, UUID.randomUUID(), 4, null), jwt(UUID.randomUUID(), "ROLE_DRIVER"))).getStatusCode());

        when(repository.existsByTripId(trip)).thenReturn(true);
        assertEquals(HttpStatus.CONFLICT, assertThrows(ResponseStatusException.class,
                () -> service.createRating(new CreateRatingRequest(trip, UUID.randomUUID(), 4, null), jwt(UUID.randomUUID(), "ROLE_USER"))).getStatusCode());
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
}


package com.krekno.ratingservice.service;

import com.krekno.ratingservice.client.TripClient;
import com.krekno.ratingservice.client.TripSummary;
import com.krekno.ratingservice.dto.event.RatingChangedEvent;
import com.krekno.ratingservice.entity.Rating;
import com.krekno.ratingservice.entity.dto.CreateRatingRequest;
import com.krekno.ratingservice.entity.dto.UpdateRatingRequest;
import com.krekno.ratingservice.exception.RatingNotFoundException;
import com.krekno.ratingservice.repository.RatingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RatingService {

    private final RatingRepository ratingRepository;
    private final TripClient tripClient;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public Rating createRating(CreateRatingRequest request, Jwt jwt) {
        String scope = jwt.getClaimAsString("scope");
        // A driver is also a person and may rate a ride they took as a customer.
        if (!hasRole(scope, "ROLE_USER") && !hasRole(scope, "ROLE_DRIVER")) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Only users can submit ratings"
            );
        }

        UUID customerId = getUserId(jwt);

        // Verify membership/status/driver before revealing whether a rating already exists.
        verifyTrip(request, customerId, jwt.getTokenValue());

        if (ratingRepository.existsByTripId(request.tripId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A rating already exists for this trip"
            );
        }

        Rating rating = Rating.builder()
                .customerId(customerId)
                .driverId(request.driverId())
                .tripId(request.tripId())
                .score(request.score())
                .comment(request.comment())
                .build();

        Rating saved = ratingRepository.save(rating);
        publishRatingChanged(saved.getDriverId());
        return saved;
    }

    @Transactional
    public Rating updateRating(UpdateRatingRequest request, Jwt jwt) {
        UUID customerId = getUserId(jwt);

        Rating rating = ratingRepository.findById(request.ratingId())
                .orElseThrow(() -> new RatingNotFoundException(
                        request.ratingId()
                ));

        verifyOwnership(rating, customerId);

        rating.setScore(request.score());
        rating.setComment(request.comment());

        Rating saved = ratingRepository.save(rating);
        publishRatingChanged(saved.getDriverId());
        return saved;
    }

    @Transactional
    public void deleteRating(UUID id, Jwt jwt) {
        UUID customerId = getUserId(jwt);

        Rating rating = ratingRepository.findById(id)
                .orElseThrow(() -> new RatingNotFoundException(id));

        verifyOwnership(rating, customerId);

        UUID driverId = rating.getDriverId();
        ratingRepository.delete(rating);
        publishRatingChanged(driverId);
    }

    public List<Rating> getAllRatingsByCustomerId(Jwt jwt) {
        UUID customerId = getUserId(jwt);

        return ratingRepository.findAllByCustomerId(customerId);
    }

    public List<Rating> getAllRatingsByDriverId(UUID driverId) {
        return ratingRepository.findAllByDriverId(driverId);
    }

    public Rating getRatingById(UUID id) {
        return ratingRepository.findById(id)
                .orElseThrow(() -> new RatingNotFoundException(id));
    }

    public Double getMeanScore(UUID driverId) {
        return ratingRepository.getMeanScore(driverId);
    }

    private void verifyTrip(CreateRatingRequest request, UUID customerId, String accessToken) {
        TripSummary trip;
        try {
            trip = tripClient.getTrip(request.tripId(), accessToken);
        } catch (RestClientResponseException ex) {
            int status = ex.getStatusCode().value();
            if (status == HttpStatus.NOT_FOUND.value()) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Trip not found");
            }
            if (status == HttpStatus.FORBIDDEN.value() || status == HttpStatus.UNAUTHORIZED.value()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized for this trip");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to verify the trip");
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to verify the trip");
        }

        if (trip == null) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to verify the trip");
        }
        if (!customerId.equals(trip.customerId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the trip customer can rate it");
        }
        if (!"COMPLETED".equals(trip.status())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only completed trips can be rated");
        }
        if (trip.driverId() == null || !trip.driverId().equals(request.driverId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "driverId does not match the trip");
        }
    }

    private void publishRatingChanged(UUID driverId) {
        Double mean = ratingRepository.getMeanScore(driverId);
        long count = ratingRepository.countByDriverId(driverId);
        eventPublisher.publishEvent(new RatingChangedEvent(
                UUID.randomUUID(),
                driverId,
                mean != null ? mean : 0.0,
                (int) count
        ));
    }

    private void verifyOwnership(Rating rating, UUID customerId) {
        if (!rating.getCustomerId().equals(customerId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not authorized to modify this rating"
            );
        }
    }

    private boolean hasRole(String scope, String role) {
        return scope != null && Arrays.asList(scope.split("\\s+")).contains(role);
    }

    private UUID getUserId(Jwt jwt) {
        return UUID.fromString(
                Objects.requireNonNull(jwt.getSubject())
        );
    }
}

package com.krekno.tripservice.service;

import com.krekno.tripservice.dto.DriverOfferResponse;
import com.krekno.tripservice.dto.TripResponse;
import com.krekno.tripservice.dto.event.DriverOfferEvent;
import com.krekno.tripservice.dto.event.DriverStatusEvent;
import com.krekno.tripservice.dto.event.TripCandidatesEvent;
import com.krekno.tripservice.entity.DriverReservation;
import com.krekno.tripservice.entity.Trip;
import com.krekno.tripservice.entity.TripCandidate;
import com.krekno.tripservice.entity.TripOffer;
import com.krekno.tripservice.entity.enums.DriverStatus;
import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.repository.DriverReservationRepository;
import com.krekno.tripservice.repository.TripCandidateRepository;
import com.krekno.tripservice.repository.TripOfferRepository;
import com.krekno.tripservice.repository.TripRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class DriverOfferService {
    private final TripRepository tripRepository;
    private final TripCandidateRepository candidateRepository;
    private final TripOfferRepository offerRepository;
    private final DriverReservationRepository reservationRepository;
    private final OutboxService outboxService;
    private final TripNotificationPublisher tripNotificationPublisher;

    @Value("${matching.offer-timeout-seconds:20}")
    private long offerTimeoutSeconds;

    @KafkaListener(topics = "driver-candidates", groupId = "trip-service-candidates",
            properties = {"spring.json.value.default.type=com.krekno.tripservice.dto.event.TripCandidatesEvent"})
    @Transactional
    public void receiveCandidates(TripCandidatesEvent event) {
        if (event == null || event.tripId() == null || event.candidates() == null) return;
        Trip trip = tripRepository.findByIdForUpdate(event.tripId()).orElse(null);
        if (trip == null || trip.getStatus() != TripStatus.REQUESTED
                || !candidateRepository.findByTripIdOrderByPositionAsc(event.tripId()).isEmpty()) return;

        int position = 0;
        for (TripCandidatesEvent.Candidate candidate : event.candidates()) {
            if (candidate == null || candidate.driverId() == null || candidate.duration() == null) continue;
            candidateRepository.save(TripCandidate.builder().tripId(event.tripId())
                    .driverId(candidate.driverId()).duration(candidate.duration())
                    .position(position++).attempted(false).build());
        }
        offerNext(trip);
    }

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public TripResponse accept(UUID offerId, Jwt jwt) {
        UUID userId = requireDriver(jwt);
        TripOffer offer = offerRepository.findByIdForUpdate(offerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offer not found"));
        if (!offer.getDriverId().equals(userId)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Offer belongs to another driver");
        Trip trip = tripRepository.findByIdForUpdate(offer.getTripId()).orElseThrow();
        if (!"PENDING".equals(offer.getStatus()) || trip.getStatus() != TripStatus.REQUESTED)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Offer is no longer active");
        if (!offer.getExpiresAt().isAfter(Instant.now())) {
            closeOffer(offer, "TIMED_OUT");
            offerNext(trip);
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Offer has expired");
        }

        DriverReservation reservation = reservationRepository.findById(userId)
                .filter(r -> r.getTripId().equals(trip.getId()) && r.getOfferId().equals(offerId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Driver reservation is no longer active"));
        reservation.setReservedUntil(null);
        reservationRepository.save(reservation);
        offer.setStatus("ACCEPTED");
        trip.setDriverId(userId);
        trip.setStatus(TripStatus.DRIVER_ASSIGNED);
        tripRepository.save(trip);
        offerRepository.save(offer);
        publishDriverStatus(trip, DriverStatus.ON_TRIP, "DriverAssigned");
        tripNotificationPublisher.publish(trip, "DRIVER_ASSIGNED");
        return TripResponse.from(trip);
    }

    @Transactional(noRollbackFor = ResponseStatusException.class)
    public void reject(UUID offerId, Jwt jwt) {
        UUID userId = requireDriver(jwt);
        TripOffer offer = offerRepository.findByIdForUpdate(offerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offer not found"));
        if (!offer.getDriverId().equals(userId)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Offer belongs to another driver");
        Trip trip = tripRepository.findByIdForUpdate(offer.getTripId()).orElseThrow();
        if (!"PENDING".equals(offer.getStatus()) || trip.getStatus() != TripStatus.REQUESTED)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Offer is no longer active");
        boolean expired = !offer.getExpiresAt().isAfter(Instant.now());
        closeOffer(offer, expired ? "TIMED_OUT" : "REJECTED");
        offerNext(trip);
        if (expired) throw new ResponseStatusException(HttpStatus.CONFLICT, "Offer has expired");
    }

    @Transactional
    public void expire(UUID offerId) {
        TripOffer offer = offerRepository.findByIdForUpdate(offerId).orElse(null);
        if (offer == null || !"PENDING".equals(offer.getStatus()) || offer.getExpiresAt().isAfter(Instant.now())) return;
        Trip trip = tripRepository.findByIdForUpdate(offer.getTripId()).orElse(null);
        if (trip == null || trip.getStatus() != TripStatus.REQUESTED) return;
        closeOffer(offer, "TIMED_OUT");
        offerNext(trip);
    }

    @Transactional(readOnly = true)
    public DriverOfferResponse currentOffer(Jwt jwt) {
        UUID driverId = requireDriver(jwt);
        return offerRepository.findFirstByDriverIdAndStatusAndExpiresAtAfter(driverId, "PENDING", Instant.now())
                .map(o -> new DriverOfferResponse(o.getId(), o.getTripId(), o.getDriverId(), o.getDuration(), o.getExpiresAt()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No pending offer"));
    }

    @Transactional
    public void releaseForTrip(UUID tripId, UUID driverId) {
        if (driverId != null) reservationRepository.deleteByDriverIdAndTripId(driverId, tripId);
    }

    @Transactional
    public void cancelPendingForTrip(UUID tripId) {
        offerRepository.findAllByTripIdAndStatus(tripId, "PENDING").forEach(offer -> closeOffer(offer, "CANCELLED"));
        reservationRepository.deleteByTripId(tripId);
    }

    @Transactional
    public void deleteExpiredReservations() {
        reservationRepository.deleteByReservedUntilBefore(Instant.now());
        reservationRepository.deleteForTerminalTrips();
    }

    private void offerNext(Trip trip) {
        List<TripCandidate> candidates = candidateRepository.findByTripIdOrderByPositionAsc(trip.getId());
        int index = trip.getCandidateIndex() == null ? 0 : trip.getCandidateIndex();
        while (index < candidates.size()) {
            TripCandidate candidate = candidates.get(index++);
            candidate.setAttempted(true);
            trip.setCandidateIndex(index);
            Instant now = Instant.now();
            Instant expiresAt = now.plusSeconds(offerTimeoutSeconds);
            TripOffer offer = TripOffer.builder().id(UUID.randomUUID()).tripId(trip.getId())
                    .driverId(candidate.getDriverId()).duration(candidate.getDuration()).status("PENDING")
                    .createdAt(now).expiresAt(expiresAt).build();
            offerRepository.save(offer);
            if (reservationRepository.claim(candidate.getDriverId(), trip.getId(), offer.getId(), expiresAt) == 0) {
                offer.setStatus("UNAVAILABLE");
                continue;
            }
            outboxService.saveEvent(trip.getId(), "DriverOfferCreated", "driver-offer-created",
                    new DriverOfferEvent(offer.getId(), trip.getId(), candidate.getDriverId(), candidate.getDuration(), expiresAt));
            tripRepository.save(trip);
            return;
        }
        trip.setStatus(TripStatus.NO_DRIVER_AVAILABLE);
        trip.setLastRematchAt(Instant.now());
        tripRepository.save(trip);
        tripNotificationPublisher.publish(trip, "NO_DRIVER_AVAILABLE");
    }

    private void closeOffer(TripOffer offer, String status) {
        offer.setStatus(status);
        offerRepository.save(offer);
        reservationRepository.deleteByDriverIdAndTripId(offer.getDriverId(), offer.getTripId());
    }

    private UUID requireDriver(Jwt jwt) {
        String scopes = jwt.getClaimAsString("scope");
        if (scopes == null || !List.of(scopes.split("\\s+")).contains("ROLE_DRIVER"))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Driver role required");
        return UUID.fromString(jwt.getSubject());
    }

    private void publishDriverStatus(Trip trip, DriverStatus status, String eventType) {
        UUID partitionKey = trip.getDriverId() != null ? trip.getDriverId() : trip.getId();
        outboxService.saveEvent(partitionKey, eventType, "driver-status",
                new DriverStatusEvent(UUID.randomUUID(), trip.getDriverId(), trip.getId(), status));
    }
}

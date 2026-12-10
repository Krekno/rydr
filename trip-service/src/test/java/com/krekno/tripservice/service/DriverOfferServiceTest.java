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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DriverOfferServiceTest {

    private static final long OFFER_TIMEOUT_SECONDS = 20;
    private static final String DRIVER_SCOPE = "ROLE_DRIVER";

    @Mock TripRepository tripRepository;
    @Mock TripCandidateRepository candidateRepository;
    @Mock TripOfferRepository offerRepository;
    @Mock DriverReservationRepository reservationRepository;
    @Mock OutboxService outboxService;
    @Mock TripNotificationPublisher tripNotificationPublisher;

    private DriverOfferService service;

    @BeforeEach
    void setUp() {
        service = new DriverOfferService(tripRepository, candidateRepository, offerRepository,
                reservationRepository, outboxService, tripNotificationPublisher);
        ReflectionTestUtils.setField(service, "offerTimeoutSeconds", OFFER_TIMEOUT_SECONDS);
    }

    // ---------- helpers ----------

    private static Jwt jwt(UUID userId, String scope) {
        return Jwt.withTokenValue("token").header("alg", "none")
                .subject(userId.toString()).claim("scope", scope).build();
    }

    private static Trip trip(UUID id, TripStatus status) {
        return Trip.builder().id(id).customerId(UUID.randomUUID()).status(status).build();
    }

    private static TripOffer offer(UUID id, UUID tripId, UUID driverId, String status, Instant expiresAt) {
        return TripOffer.builder().id(id).tripId(tripId).driverId(driverId).duration(120.0)
                .status(status).createdAt(Instant.now().minusSeconds(30)).expiresAt(expiresAt).build();
    }

    private static TripCandidate candidate(UUID tripId, UUID driverId, int position) {
        return TripCandidate.builder().tripId(tripId).driverId(driverId).duration(100.0 + position)
                .position(position).attempted(true).build();
    }

    private static TripCandidatesEvent.Candidate dto(UUID driverId, Double duration) {
        return new TripCandidatesEvent.Candidate(driverId, duration);
    }

    private static void assertStatus(HttpStatus expected, org.junit.jupiter.api.function.Executable action) {
        assertEquals(expected, assertThrows(ResponseStatusException.class, action).getStatusCode());
    }

    private static List<TripOffer> savedOffers(ArgumentCaptor<TripOffer> captor) {
        return new ArrayList<>(captor.getAllValues());
    }

    // ---------- receiveCandidates ----------

    @Test
    void receiveCandidates_ignoresInvalidEvent() {
        service.receiveCandidates(null);
        service.receiveCandidates(new TripCandidatesEvent(null, List.of()));
        service.receiveCandidates(new TripCandidatesEvent(UUID.randomUUID(), null));

        verifyNoInteractions(tripRepository, candidateRepository, offerRepository, reservationRepository, outboxService);
    }

    @Test
    void receiveCandidates_ignoresNonRequestedTrip() {
        UUID tripId = UUID.randomUUID();
        when(tripRepository.findByIdForUpdate(tripId))
                .thenReturn(Optional.of(trip(tripId, TripStatus.DRIVER_ASSIGNED)));

        service.receiveCandidates(new TripCandidatesEvent(tripId, List.of(dto(UUID.randomUUID(), 100.0))));

        verifyNoInteractions(candidateRepository, offerRepository, reservationRepository, outboxService);
    }

    @Test
    void receiveCandidates_ignoresDuplicateDelivery() {
        UUID tripId = UUID.randomUUID();
        when(tripRepository.findByIdForUpdate(tripId))
                .thenReturn(Optional.of(trip(tripId, TripStatus.REQUESTED)));
        when(candidateRepository.findByTripIdOrderByPositionAsc(tripId))
                .thenReturn(List.of(candidate(tripId, UUID.randomUUID(), 0)));

        service.receiveCandidates(new TripCandidatesEvent(tripId, List.of(dto(UUID.randomUUID(), 100.0))));

        verify(candidateRepository, never()).save(any());
        verifyNoInteractions(offerRepository, reservationRepository, outboxService);
    }

    @Test
    void receiveCandidates_savesCandidatesInPublishOrder() {
        UUID tripId = UUID.randomUUID();
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        UUID third = UUID.randomUUID();
        when(tripRepository.findByIdForUpdate(tripId))
                .thenReturn(Optional.of(trip(tripId, TripStatus.REQUESTED)));
        when(candidateRepository.findByTripIdOrderByPositionAsc(tripId)).thenReturn(List.of());

        service.receiveCandidates(new TripCandidatesEvent(tripId,
                List.of(dto(first, 100.0), dto(second, 200.0), dto(third, 300.0))));

        ArgumentCaptor<TripCandidate> captor = ArgumentCaptor.forClass(TripCandidate.class);
        verify(candidateRepository, times(3)).save(captor.capture());
        List<TripCandidate> saved = captor.getAllValues();
        assertEquals(List.of(first, second, third), saved.stream().map(TripCandidate::getDriverId).toList());
        assertEquals(List.of(0, 1, 2), saved.stream().map(TripCandidate::getPosition).toList());
        assertTrue(saved.stream().noneMatch(TripCandidate::getAttempted));
    }

    @Test
    void receiveCandidates_skipsNullCandidateFields() {
        UUID tripId = UUID.randomUUID();
        UUID valid = UUID.randomUUID();
        when(tripRepository.findByIdForUpdate(tripId))
                .thenReturn(Optional.of(trip(tripId, TripStatus.REQUESTED)));
        when(candidateRepository.findByTripIdOrderByPositionAsc(tripId)).thenReturn(List.of());

        service.receiveCandidates(new TripCandidatesEvent(tripId,
                Arrays.asList(dto(valid, 100.0), dto(null, 200.0), dto(UUID.randomUUID(), null), null)));

        ArgumentCaptor<TripCandidate> captor = ArgumentCaptor.forClass(TripCandidate.class);
        verify(candidateRepository).save(captor.capture());
        assertEquals(valid, captor.getValue().getDriverId());
        assertEquals(0, captor.getValue().getPosition());
    }

    @Test
    void receiveCandidates_createsFirstOfferForTopCandidate() {
        UUID tripId = UUID.randomUUID();
        UUID firstDriver = UUID.randomUUID();
        UUID secondDriver = UUID.randomUUID();
        Trip trip = trip(tripId, TripStatus.REQUESTED);
        List<TripCandidate> savedCandidates = new ArrayList<>();
        when(tripRepository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));
        when(candidateRepository.findByTripIdOrderByPositionAsc(tripId))
                .thenAnswer(invocation -> List.copyOf(savedCandidates));
        when(candidateRepository.save(any())).thenAnswer(invocation -> {
            TripCandidate value = invocation.getArgument(0);
            savedCandidates.add(value);
            return value;
        });
        when(reservationRepository.claim(eq(firstDriver), eq(tripId), any(), any())).thenReturn(1);
        Instant before = Instant.now();

        service.receiveCandidates(new TripCandidatesEvent(tripId,
                List.of(dto(firstDriver, 120.0), dto(secondDriver, 180.0))));

        ArgumentCaptor<TripOffer> offerCaptor = ArgumentCaptor.forClass(TripOffer.class);
        verify(offerRepository).save(offerCaptor.capture());
        TripOffer created = offerCaptor.getValue();
        assertEquals(tripId, created.getTripId());
        assertEquals(firstDriver, created.getDriverId());
        assertEquals(120.0, created.getDuration());
        assertEquals("PENDING", created.getStatus());
        assertTrue(created.getExpiresAt().isAfter(before.plusSeconds(OFFER_TIMEOUT_SECONDS - 2)));
        assertTrue(created.getExpiresAt().isBefore(before.plusSeconds(OFFER_TIMEOUT_SECONDS + 2)));

        assertEquals(1, trip.getCandidateIndex());
        assertEquals(TripStatus.REQUESTED, trip.getStatus());

        ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);
        verify(outboxService).saveEvent(eq(tripId), eq("DriverOfferCreated"), eq("driver-offer-created"), eventCaptor.capture());
        DriverOfferEvent event = (DriverOfferEvent) eventCaptor.getValue();
        assertEquals(created.getId(), event.offerId());
        assertEquals(tripId, event.tripId());
        assertEquals(firstDriver, event.driverId());
        assertEquals(120.0, event.duration());
        assertEquals(created.getExpiresAt(), event.expiresAt());
    }

    // ---------- accept ----------

    @Test
    void accept_requiresDriverRole() {
        assertStatus(HttpStatus.FORBIDDEN,
                () -> service.accept(UUID.randomUUID(), jwt(UUID.randomUUID(), "ROLE_USER")));

        verifyNoInteractions(offerRepository, tripRepository, reservationRepository, outboxService);
    }

    @Test
    void accept_offerNotFound() {
        UUID offerId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.empty());

        assertStatus(HttpStatus.NOT_FOUND,
                () -> service.accept(offerId, jwt(UUID.randomUUID(), DRIVER_SCOPE)));

        verifyNoInteractions(tripRepository, reservationRepository, outboxService);
    }

    @Test
    void accept_offerBelongsToAnotherDriver() {
        UUID offerId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(
                Optional.of(offer(offerId, UUID.randomUUID(), UUID.randomUUID(), "PENDING", Instant.now().plusSeconds(10))));

        assertStatus(HttpStatus.FORBIDDEN,
                () -> service.accept(offerId, jwt(UUID.randomUUID(), DRIVER_SCOPE)));

        verifyNoInteractions(tripRepository, reservationRepository, outboxService);
    }

    @Test
    void accept_whenOfferNotPending() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(
                Optional.of(offer(offerId, tripId, driverId, "REJECTED", Instant.now().plusSeconds(10))));
        when(tripRepository.findByIdForUpdate(tripId))
                .thenReturn(Optional.of(trip(tripId, TripStatus.REQUESTED)));

        assertStatus(HttpStatus.CONFLICT, () -> service.accept(offerId, jwt(driverId, DRIVER_SCOPE)));

        verify(offerRepository, never()).save(any());
        verifyNoInteractions(outboxService);
    }

    @Test
    void accept_whenTripNotRequested() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(
                Optional.of(offer(offerId, tripId, driverId, "PENDING", Instant.now().plusSeconds(10))));
        when(tripRepository.findByIdForUpdate(tripId))
                .thenReturn(Optional.of(trip(tripId, TripStatus.CANCELLED)));

        assertStatus(HttpStatus.CONFLICT, () -> service.accept(offerId, jwt(driverId, DRIVER_SCOPE)));

        verify(offerRepository, never()).save(any());
        verifyNoInteractions(outboxService);
    }

    @Test
    void accept_whenExpired_closesOfferAndOffersNext() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();
        TripOffer expired = offer(offerId, tripId, driverId, "PENDING", Instant.now().minusSeconds(1));
        Trip trip = trip(tripId, TripStatus.REQUESTED);
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.of(expired));
        when(tripRepository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));

        assertStatus(HttpStatus.CONFLICT, () -> service.accept(offerId, jwt(driverId, DRIVER_SCOPE)));

        assertEquals("TIMED_OUT", expired.getStatus());
        assertEquals(TripStatus.NO_DRIVER_AVAILABLE, trip.getStatus());
        verify(reservationRepository).deleteByDriverIdAndTripId(driverId, tripId);
        verifyNoInteractions(outboxService);
    }

    @Test
    void accept_whenReservationMissing() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(
                Optional.of(offer(offerId, tripId, driverId, "PENDING", Instant.now().plusSeconds(10))));
        when(tripRepository.findByIdForUpdate(tripId))
                .thenReturn(Optional.of(trip(tripId, TripStatus.REQUESTED)));
        when(reservationRepository.findById(driverId)).thenReturn(Optional.empty());

        assertStatus(HttpStatus.CONFLICT, () -> service.accept(offerId, jwt(driverId, DRIVER_SCOPE)));

        verify(offerRepository, never()).save(any());
        verifyNoInteractions(outboxService);
    }

    @Test
    void accept_whenReservationBelongsToAnotherOffer() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(
                Optional.of(offer(offerId, tripId, driverId, "PENDING", Instant.now().plusSeconds(10))));
        when(tripRepository.findByIdForUpdate(tripId))
                .thenReturn(Optional.of(trip(tripId, TripStatus.REQUESTED)));
        when(reservationRepository.findById(driverId)).thenReturn(Optional.of(
                DriverReservation.builder().driverId(driverId).tripId(tripId)
                        .offerId(UUID.randomUUID()).reservedUntil(Instant.now().plusSeconds(10)).build()));

        assertStatus(HttpStatus.CONFLICT, () -> service.accept(offerId, jwt(driverId, DRIVER_SCOPE)));

        verify(offerRepository, never()).save(any());
        verifyNoInteractions(outboxService);
    }

    @Test
    void accept_success_assignsDriverAndClearsReservation() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();
        TripOffer offer = offer(offerId, tripId, driverId, "PENDING", Instant.now().plusSeconds(10));
        Trip trip = trip(tripId, TripStatus.REQUESTED);
        DriverReservation reservation = DriverReservation.builder().driverId(driverId).tripId(tripId)
                .offerId(offerId).reservedUntil(Instant.now().plusSeconds(10)).build();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.of(offer));
        when(tripRepository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));
        when(reservationRepository.findById(driverId)).thenReturn(Optional.of(reservation));

        TripResponse response = service.accept(offerId, jwt(driverId, DRIVER_SCOPE));

        assertEquals("ACCEPTED", offer.getStatus());
        assertEquals(driverId, trip.getDriverId());
        assertEquals(TripStatus.DRIVER_ASSIGNED, trip.getStatus());
        assertNull(reservation.getReservedUntil());
        verify(reservationRepository).save(reservation);
        verify(tripRepository).save(trip);
        verify(offerRepository).save(offer);

        assertEquals(tripId, response.id());
        assertEquals(driverId, response.driverId());
        assertEquals(TripStatus.DRIVER_ASSIGNED, response.status());

        ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);
        verify(outboxService).saveEvent(eq(driverId), eq("DriverAssigned"), eq("driver-status"), eventCaptor.capture());
        DriverStatusEvent event = (DriverStatusEvent) eventCaptor.getValue();
        assertEquals(driverId, event.driverId());
        assertEquals(tripId, event.tripId());
        assertEquals(DriverStatus.ON_TRIP, event.status());
        verify(tripNotificationPublisher).publish(trip, "DRIVER_ASSIGNED");
    }

    // ---------- reject ----------

    @Test
    void reject_requiresDriverRole() {
        assertStatus(HttpStatus.FORBIDDEN,
                () -> service.reject(UUID.randomUUID(), jwt(UUID.randomUUID(), "ROLE_USER")));

        verifyNoInteractions(offerRepository, tripRepository, reservationRepository);
    }

    @Test
    void reject_notFound() {
        UUID offerId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.empty());

        assertStatus(HttpStatus.NOT_FOUND,
                () -> service.reject(offerId, jwt(UUID.randomUUID(), DRIVER_SCOPE)));

        verifyNoInteractions(tripRepository, reservationRepository);
    }

    @Test
    void reject_otherDriversOffer() {
        UUID offerId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(
                Optional.of(offer(offerId, UUID.randomUUID(), UUID.randomUUID(), "PENDING", Instant.now().plusSeconds(10))));

        assertStatus(HttpStatus.FORBIDDEN,
                () -> service.reject(offerId, jwt(UUID.randomUUID(), DRIVER_SCOPE)));

        verifyNoInteractions(tripRepository, reservationRepository);
    }

    @Test
    void reject_whenInactive() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(
                Optional.of(offer(offerId, tripId, driverId, "ACCEPTED", Instant.now().plusSeconds(10))));
        when(tripRepository.findByIdForUpdate(tripId))
                .thenReturn(Optional.of(trip(tripId, TripStatus.REQUESTED)));

        assertStatus(HttpStatus.CONFLICT, () -> service.reject(offerId, jwt(driverId, DRIVER_SCOPE)));

        verify(offerRepository, never()).save(any());
    }

    @Test
    void reject_success_closesRejectedAndOffersNext() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID firstDriver = UUID.randomUUID();
        UUID secondDriver = UUID.randomUUID();
        Trip trip = trip(tripId, TripStatus.REQUESTED);
        trip.setCandidateIndex(1);
        TripOffer trigger = offer(offerId, tripId, firstDriver, "PENDING", Instant.now().plusSeconds(10));
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.of(trigger));
        when(tripRepository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));
        when(candidateRepository.findByTripIdOrderByPositionAsc(tripId)).thenReturn(List.of(
                candidate(tripId, firstDriver, 0), candidate(tripId, secondDriver, 1)));
        when(reservationRepository.claim(eq(secondDriver), eq(tripId), any(), any())).thenReturn(1);

        service.reject(offerId, jwt(firstDriver, DRIVER_SCOPE));

        assertEquals("REJECTED", trigger.getStatus());
        ArgumentCaptor<TripOffer> captor = ArgumentCaptor.forClass(TripOffer.class);
        verify(offerRepository, times(2)).save(captor.capture());
        List<TripOffer> saved = savedOffers(captor);
        assertEquals("REJECTED", saved.get(0).getStatus());
        assertEquals("PENDING", saved.get(1).getStatus());
        assertEquals(secondDriver, saved.get(1).getDriverId());
        assertEquals(2, trip.getCandidateIndex());

        ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);
        verify(outboxService).saveEvent(eq(tripId), eq("DriverOfferCreated"), eq("driver-offer-created"), eventCaptor.capture());
        assertEquals(secondDriver, ((DriverOfferEvent) eventCaptor.getValue()).driverId());
    }

    @Test
    void reject_whenExpired_closesTimedOutAndReturnsConflict() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();
        TripOffer expired = offer(offerId, tripId, driverId, "PENDING", Instant.now().minusSeconds(1));
        Trip trip = trip(tripId, TripStatus.REQUESTED);
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.of(expired));
        when(tripRepository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));

        assertStatus(HttpStatus.CONFLICT, () -> service.reject(offerId, jwt(driverId, DRIVER_SCOPE)));

        assertEquals("TIMED_OUT", expired.getStatus());
        assertEquals(TripStatus.NO_DRIVER_AVAILABLE, trip.getStatus());
    }

    // ---------- expire ----------

    @Test
    void expire_ignoresUnknownOffer() {
        UUID offerId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.empty());

        service.expire(offerId);

        verifyNoInteractions(tripRepository, reservationRepository, outboxService);
    }

    @Test
    void expire_ignoresNonPendingOffer() {
        UUID offerId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(
                Optional.of(offer(offerId, UUID.randomUUID(), UUID.randomUUID(), "ACCEPTED", Instant.now().minusSeconds(1))));

        service.expire(offerId);

        verifyNoInteractions(tripRepository, reservationRepository, outboxService);
    }

    @Test
    void expire_ignoresNotYetExpiredOffer() {
        UUID offerId = UUID.randomUUID();
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(
                Optional.of(offer(offerId, UUID.randomUUID(), UUID.randomUUID(), "PENDING", Instant.now().plusSeconds(10))));

        service.expire(offerId);

        verify(offerRepository, never()).save(any());
        verifyNoInteractions(tripRepository, reservationRepository, outboxService);
    }

    @Test
    void expire_ignoresNonRequestedTrip() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        TripOffer expired = offer(offerId, tripId, UUID.randomUUID(), "PENDING", Instant.now().minusSeconds(1));
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.of(expired));
        when(tripRepository.findByIdForUpdate(tripId))
                .thenReturn(Optional.of(trip(tripId, TripStatus.CANCELLED)));

        service.expire(offerId);

        verify(offerRepository, never()).save(any());
        verifyNoInteractions(reservationRepository, outboxService);
    }

    @Test
    void expire_success_closesTimedOutAndOffersNext() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();
        TripOffer expired = offer(offerId, tripId, driverId, "PENDING", Instant.now().minusSeconds(1));
        Trip trip = trip(tripId, TripStatus.REQUESTED);
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.of(expired));
        when(tripRepository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));

        service.expire(offerId);

        assertEquals("TIMED_OUT", expired.getStatus());
        verify(reservationRepository).deleteByDriverIdAndTripId(driverId, tripId);
        assertEquals(TripStatus.NO_DRIVER_AVAILABLE, trip.getStatus());
    }

    // ---------- offerNext ----------

    @Test
    void offerNext_skipsCandidateWhenReservationClaimFails() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID skippedDriver = UUID.randomUUID();
        UUID offeredDriver = UUID.randomUUID();
        TripOffer expired = offer(offerId, tripId, UUID.randomUUID(), "PENDING", Instant.now().minusSeconds(1));
        Trip trip = trip(tripId, TripStatus.REQUESTED);
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.of(expired));
        when(tripRepository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));
        when(candidateRepository.findByTripIdOrderByPositionAsc(tripId)).thenReturn(List.of(
                candidate(tripId, skippedDriver, 0), candidate(tripId, offeredDriver, 1)));
        when(reservationRepository.claim(eq(skippedDriver), eq(tripId), any(), any())).thenReturn(0);
        when(reservationRepository.claim(eq(offeredDriver), eq(tripId), any(), any())).thenReturn(1);
        Map<UUID, TripOffer> storedOffers = new HashMap<>();
        when(offerRepository.save(any())).thenAnswer(invocation -> {
            TripOffer saved = invocation.getArgument(0);
            storedOffers.put(saved.getId(), saved);
            return saved;
        });

        service.expire(offerId);

        assertEquals(2, trip.getCandidateIndex());
        assertEquals(TripStatus.REQUESTED, trip.getStatus());

        ArgumentCaptor<TripOffer> captor = ArgumentCaptor.forClass(TripOffer.class);
        verify(offerRepository, times(3)).save(captor.capture());
        List<TripOffer> saved = savedOffers(captor);
        assertTrue(saved.stream().anyMatch(o -> skippedDriver.equals(o.getDriverId()) && "UNAVAILABLE".equals(o.getStatus())));
        assertTrue(saved.stream().anyMatch(o -> offeredDriver.equals(o.getDriverId()) && "PENDING".equals(o.getStatus())));
    }

    @Test
    void offerNext_exhaustedCandidates_marksTripNoDriverAvailable() {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        TripOffer expired = offer(offerId, tripId, UUID.randomUUID(), "PENDING", Instant.now().minusSeconds(1));
        Trip trip = trip(tripId, TripStatus.REQUESTED);
        when(offerRepository.findByIdForUpdate(offerId)).thenReturn(Optional.of(expired));
        when(tripRepository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));
        when(candidateRepository.findByTripIdOrderByPositionAsc(tripId)).thenReturn(List.of(
                candidate(tripId, first, 0), candidate(tripId, second, 1)));
        when(reservationRepository.claim(any(), eq(tripId), any(), any())).thenReturn(0);

        service.expire(offerId);

        assertEquals(TripStatus.NO_DRIVER_AVAILABLE, trip.getStatus());
        assertEquals(2, trip.getCandidateIndex());
        verify(outboxService, never()).saveEvent(any(), eq("DriverOfferCreated"), any(), any());
        verify(tripNotificationPublisher).publish(trip, "NO_DRIVER_AVAILABLE");
    }

    @Test
    void offerNext_advancesIndexAcrossOffers() {
        UUID tripId = UUID.randomUUID();
        UUID firstDriver = UUID.randomUUID();
        UUID secondDriver = UUID.randomUUID();
        Trip trip = trip(tripId, TripStatus.REQUESTED);
        List<TripCandidate> savedCandidates = new ArrayList<>();
        when(tripRepository.findByIdForUpdate(tripId)).thenReturn(Optional.of(trip));
        when(candidateRepository.findByTripIdOrderByPositionAsc(tripId))
                .thenAnswer(invocation -> List.copyOf(savedCandidates));
        when(candidateRepository.save(any())).thenAnswer(invocation -> {
            TripCandidate value = invocation.getArgument(0);
            savedCandidates.add(value);
            return value;
        });
        when(reservationRepository.claim(eq(firstDriver), eq(tripId), any(), any())).thenReturn(1);
        when(reservationRepository.claim(eq(secondDriver), eq(tripId), any(), any())).thenReturn(1);

        service.receiveCandidates(new TripCandidatesEvent(tripId,
                List.of(dto(firstDriver, 100.0), dto(secondDriver, 200.0))));

        ArgumentCaptor<TripOffer> offerCaptor = ArgumentCaptor.forClass(TripOffer.class);
        verify(offerRepository).save(offerCaptor.capture());
        TripOffer firstOffer = offerCaptor.getValue();
        assertEquals(firstDriver, firstOffer.getDriverId());
        assertEquals(1, trip.getCandidateIndex());

        when(offerRepository.findByIdForUpdate(firstOffer.getId())).thenReturn(Optional.of(firstOffer));

        service.reject(firstOffer.getId(), jwt(firstDriver, DRIVER_SCOPE));

        ArgumentCaptor<TripOffer> allOffers = ArgumentCaptor.forClass(TripOffer.class);
        verify(offerRepository, times(3)).save(allOffers.capture());
        assertEquals("REJECTED", allOffers.getAllValues().get(1).getStatus());
        TripOffer secondOffer = allOffers.getAllValues().get(2);
        assertEquals(secondDriver, secondOffer.getDriverId());
        assertEquals("PENDING", secondOffer.getStatus());
        assertEquals(2, trip.getCandidateIndex());
    }

    // ---------- currentOffer ----------

    @Test
    void currentOffer_requiresDriverRole() {
        assertStatus(HttpStatus.FORBIDDEN,
                () -> service.currentOffer(jwt(UUID.randomUUID(), "ROLE_USER")));

        verifyNoInteractions(offerRepository);
    }

    @Test
    void currentOffer_nonePending() {
        UUID driverId = UUID.randomUUID();
        when(offerRepository.findFirstByDriverIdAndStatusAndExpiresAtAfter(eq(driverId), eq("PENDING"), any()))
                .thenReturn(Optional.empty());

        assertStatus(HttpStatus.NOT_FOUND, () -> service.currentOffer(jwt(driverId, DRIVER_SCOPE)));
    }

    @Test
    void currentOffer_returnsActiveMapping() {
        UUID driverId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID offerId = UUID.randomUUID();
        Instant expiresAt = Instant.now().plusSeconds(10);
        when(offerRepository.findFirstByDriverIdAndStatusAndExpiresAtAfter(eq(driverId), eq("PENDING"), any()))
                .thenReturn(Optional.of(offer(offerId, tripId, driverId, "PENDING", expiresAt)));

        DriverOfferResponse response = service.currentOffer(jwt(driverId, DRIVER_SCOPE));

        assertEquals(offerId, response.offerId());
        assertEquals(tripId, response.tripId());
        assertEquals(driverId, response.driverId());
        assertEquals(120.0, response.duration());
        assertEquals(expiresAt, response.expiresAt());
    }

    // ---------- release / cancel ----------

    @Test
    void deleteExpiredReservationsRemovesExpiredAndTerminalRows() {
        service.deleteExpiredReservations();

        verify(reservationRepository).deleteByReservedUntilBefore(any(Instant.class));
        verify(reservationRepository).deleteForTerminalTrips();
    }

    @Test
    void releaseForTrip_deletesReservation() {
        UUID tripId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();

        service.releaseForTrip(tripId, driverId);

        verify(reservationRepository).deleteByDriverIdAndTripId(driverId, tripId);
    }

    @Test
    void releaseForTrip_withNullDriverDoesNothing() {
        service.releaseForTrip(UUID.randomUUID(), null);

        verifyNoInteractions(reservationRepository);
    }

    @Test
    void cancelPendingForTrip_cancelsAllPendingAndDeletesReservations() {
        UUID tripId = UUID.randomUUID();
        TripOffer first = offer(UUID.randomUUID(), tripId, UUID.randomUUID(), "PENDING", Instant.now().plusSeconds(5));
        TripOffer second = offer(UUID.randomUUID(), tripId, UUID.randomUUID(), "PENDING", Instant.now().plusSeconds(5));
        when(offerRepository.findAllByTripIdAndStatus(tripId, "PENDING")).thenReturn(List.of(first, second));

        service.cancelPendingForTrip(tripId);

        assertEquals("CANCELLED", first.getStatus());
        assertEquals("CANCELLED", second.getStatus());
        verify(reservationRepository).deleteByDriverIdAndTripId(first.getDriverId(), tripId);
        verify(reservationRepository).deleteByDriverIdAndTripId(second.getDriverId(), tripId);
        verify(reservationRepository).deleteByTripId(tripId);
    }
}

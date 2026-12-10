package com.krekno.matchingservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krekno.matchingservice.client.LocationClient;
import com.krekno.matchingservice.dto.NearbyDriverResponse;
import com.krekno.matchingservice.dto.OsrmResponse;
import com.krekno.matchingservice.dto.event.TripCandidatesEvent;
import com.krekno.matchingservice.dto.event.TripCreatedEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MatchingServiceTest {

    @Mock LocationClient locationClient;
    @Mock OsrmService osrmService;
    @Mock KafkaTemplate<String, String> kafkaTemplate;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private MatchingService service;

    @BeforeEach
    void setUp() {
        service = new MatchingService(locationClient, osrmService, kafkaTemplate, objectMapper);
        lenient().when(kafkaTemplate.send(anyString(), anyString(), anyString()))
                .thenReturn(CompletableFuture.completedFuture(null));
    }

    private TripCreatedEvent event() {
        return new TripCreatedEvent(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
                BigDecimal.TEN, 41.0, 29.0);
    }

    private NearbyDriverResponse driver(UUID id, double lat) {
        return new NearbyDriverResponse(id, lat, 29.0, 1.0, 0.0f, 0.0, Instant.now());
    }

    private TripCandidatesEvent publishedCandidates(ArgumentCaptor<String> payload) throws Exception {
        return objectMapper.readValue(payload.getValue(), TripCandidatesEvent.class);
    }

    @Test
    void matchDriver_ranksCandidatesByEtaAndPublishes() throws Exception {
        TripCreatedEvent event = event();
        UUID slowId = UUID.randomUUID();
        UUID fastId = UUID.randomUUID();
        UUID mediumId = UUID.randomUUID();
        NearbyDriverResponse slow = driver(slowId, 40.0);
        NearbyDriverResponse fast = driver(fastId, 41.1);
        NearbyDriverResponse medium = driver(mediumId, 41.2);
        when(locationClient.getNearbyDrivers(41.0, 29.0, 5.0, 10)).thenReturn(List.of(slow, fast, medium));
        when(osrmService.calculateRoute(40.0, 29.0, 41.0, 29.0)).thenReturn(new OsrmResponse.Route(3000, 300));
        when(osrmService.calculateRoute(41.1, 29.0, 41.0, 29.0)).thenReturn(new OsrmResponse.Route(1000, 100));
        when(osrmService.calculateRoute(41.2, 29.0, 41.0, 29.0)).thenReturn(new OsrmResponse.Route(2000, 200));

        service.matchDriver(event);

        ArgumentCaptor<String> payload = ArgumentCaptor.forClass(String.class);
        verify(kafkaTemplate).send(eq("driver-candidates"), eq(event.tripId().toString()), payload.capture());
        TripCandidatesEvent published = publishedCandidates(payload);
        assertEquals(event.tripId(), published.tripId());
        assertEquals(3, published.candidates().size());
        assertEquals(List.of(fastId, mediumId, slowId),
                published.candidates().stream().map(TripCandidatesEvent.Candidate::driverId).toList());
        assertEquals(List.of(100.0, 200.0, 300.0),
                published.candidates().stream().map(TripCandidatesEvent.Candidate::duration).toList());

        verify(kafkaTemplate, never()).send(eq("driver-match"), anyString(), anyString());
        verify(kafkaTemplate, never()).send(eq("trip-unmatched"), anyString(), anyString());
    }

    @Test
    void matchDriver_whenNoNearbyDriversPublishesEmptyCandidateList() throws Exception {
        TripCreatedEvent event = event();
        when(locationClient.getNearbyDrivers(41.0, 29.0, 5.0, 10)).thenReturn(List.of());

        service.matchDriver(event);

        ArgumentCaptor<String> payload = ArgumentCaptor.forClass(String.class);
        verify(kafkaTemplate).send(eq("driver-candidates"), eq(event.tripId().toString()), payload.capture());
        assertTrue(publishedCandidates(payload).candidates().isEmpty());
        verifyNoInteractions(osrmService);
    }

    @Test
    void matchDriver_whenLocationServiceReturnsNullPublishesEmptyCandidateList() throws Exception {
        TripCreatedEvent event = event();
        when(locationClient.getNearbyDrivers(41.0, 29.0, 5.0, 10)).thenReturn(null);

        service.matchDriver(event);

        ArgumentCaptor<String> payload = ArgumentCaptor.forClass(String.class);
        verify(kafkaTemplate).send(eq("driver-candidates"), eq(event.tripId().toString()), payload.capture());
        assertTrue(publishedCandidates(payload).candidates().isEmpty());
        verifyNoInteractions(osrmService);
    }

    @Test
    void matchDriver_whenAllRoutesFailPublishesEmptyCandidateList() throws Exception {
        TripCreatedEvent event = event();
        when(locationClient.getNearbyDrivers(41.0, 29.0, 5.0, 10))
                .thenReturn(List.of(driver(UUID.randomUUID(), 41.1)));
        when(osrmService.calculateRoute(41.1, 29.0, 41.0, 29.0))
                .thenThrow(new IllegalStateException("OSRM unavailable"));

        service.matchDriver(event);

        ArgumentCaptor<String> payload = ArgumentCaptor.forClass(String.class);
        verify(kafkaTemplate).send(eq("driver-candidates"), eq(event.tripId().toString()), payload.capture());
        assertTrue(publishedCandidates(payload).candidates().isEmpty());
    }

    @Test
    void matchDriver_skipsDriverWithNullRoute() throws Exception {
        TripCreatedEvent event = event();
        UUID nullRouteId = UUID.randomUUID();
        UUID validId = UUID.randomUUID();
        when(locationClient.getNearbyDrivers(41.0, 29.0, 5.0, 10))
                .thenReturn(List.of(driver(nullRouteId, 40.0), driver(validId, 41.1)));
        when(osrmService.calculateRoute(40.0, 29.0, 41.0, 29.0)).thenReturn(null);
        when(osrmService.calculateRoute(41.1, 29.0, 41.0, 29.0)).thenReturn(new OsrmResponse.Route(1000, 150));

        service.matchDriver(event);

        ArgumentCaptor<String> payload = ArgumentCaptor.forClass(String.class);
        verify(kafkaTemplate).send(eq("driver-candidates"), eq(event.tripId().toString()), payload.capture());
        TripCandidatesEvent published = publishedCandidates(payload);
        assertEquals(1, published.candidates().size());
        assertEquals(validId, published.candidates().getFirst().driverId());
        assertEquals(150.0, published.candidates().getFirst().duration());
    }

    @Test
    void matchDriver_ignoresInvalidEvent() {
        TripCreatedEvent noLat = new TripCreatedEvent(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
                BigDecimal.TEN, null, 29.0);
        TripCreatedEvent noLon = new TripCreatedEvent(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(),
                BigDecimal.TEN, 41.0, null);
        TripCreatedEvent noTripId = new TripCreatedEvent(UUID.randomUUID(), null, UUID.randomUUID(),
                BigDecimal.TEN, 41.0, 29.0);

        service.matchDriver(null);
        service.matchDriver(noLat);
        service.matchDriver(noLon);
        service.matchDriver(noTripId);

        verifyNoInteractions(locationClient, osrmService, kafkaTemplate);
    }

    @Test
    void matchDriver_whenSerializationFailsThrowsIllegalStateException() {
        ObjectMapper failingMapper = new ObjectMapper() {
            @Override
            public String writeValueAsString(Object value) throws JsonProcessingException {
                throw new JsonProcessingException("cannot serialize") {};
            }
        };
        MatchingService failingService = new MatchingService(locationClient, osrmService, kafkaTemplate, failingMapper);
        TripCreatedEvent event = event();
        when(locationClient.getNearbyDrivers(41.0, 29.0, 5.0, 10)).thenReturn(List.of());

        assertThrows(IllegalStateException.class, () -> failingService.matchDriver(event));
        verify(kafkaTemplate, never()).send(anyString(), anyString(), anyString());
    }

    @Test
    void matchDriver_whenPublishFailsThrowsSoTheListenerCanRetry() {
        TripCreatedEvent event = event();
        when(locationClient.getNearbyDrivers(41.0, 29.0, 5.0, 10)).thenReturn(List.of());
        when(kafkaTemplate.send(anyString(), anyString(), anyString()))
                .thenReturn(CompletableFuture.failedFuture(new RuntimeException("kafka down")));

        assertThrows(IllegalStateException.class, () -> service.matchDriver(event));
    }

    @Test
    void matchDriver_skipsDriverWithMissingCoordinates() throws Exception {
        TripCreatedEvent event = event();
        UUID missingCoordinates = UUID.randomUUID();
        UUID valid = UUID.randomUUID();
        when(locationClient.getNearbyDrivers(41.0, 29.0, 5.0, 10)).thenReturn(List.of(
                new NearbyDriverResponse(missingCoordinates, null, null, 1.0, 0.0f, 0.0, Instant.now()),
                new NearbyDriverResponse(valid, 41.1, 29.0, 1.0, 0.0f, 0.0, Instant.now())));
        when(osrmService.calculateRoute(41.1, 29.0, 41.0, 29.0))
                .thenReturn(new OsrmResponse.Route(1000, 100));

        service.matchDriver(event);

        ArgumentCaptor<String> payload = ArgumentCaptor.forClass(String.class);
        verify(kafkaTemplate).send(eq("driver-candidates"), eq(event.tripId().toString()), payload.capture());
        TripCandidatesEvent published = publishedCandidates(payload);
        assertEquals(1, published.candidates().size());
        assertEquals(valid, published.candidates().getFirst().driverId());
    }
}

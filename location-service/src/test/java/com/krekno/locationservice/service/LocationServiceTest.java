package com.krekno.locationservice.service;

import com.krekno.locationservice.dto.DriverLocationDetails;
import com.krekno.locationservice.dto.DriverLocationEvent;
import com.krekno.locationservice.dto.DriverLocationPingRequest;
import com.krekno.locationservice.dto.NearbyDriverResponse;
import com.krekno.locationservice.dto.event.DriverStatusEvent;
import com.krekno.locationservice.dto.event.DriverOfferEvent;
import com.krekno.locationservice.dto.event.TripNotificationEvent;
import com.krekno.locationservice.dto.enums.DriverStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.geo.Circle;
import org.springframework.data.geo.Distance;
import org.springframework.data.geo.GeoResult;
import org.springframework.data.geo.GeoResults;
import org.springframework.data.geo.Metrics;
import org.springframework.data.geo.Point;
import org.springframework.data.redis.connection.RedisGeoCommands;
import org.springframework.data.redis.core.GeoOperations;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.core.ZSetOperations;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LocationServiceTest {

    private static final String GEO_KEY = "test:geo";
    private static final String META_KEY = "test:meta";
    private static final String STATUS_KEY = "test:status";
    private static final long TIMEOUT_SECONDS = 45;
    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    @Mock
    private RedisTemplate<String, Object> redisTemplate;
    @Mock
    private SimpMessagingTemplate messagingTemplate;
    @Mock
    private GeoOperations<String, Object> geoOps;
    @Mock
    private HashOperations<String, Object, Object> hashOps;
    @Mock
    private ZSetOperations<String, Object> zSetOps;

    private LocationService service;

    @BeforeEach
    void setUp() {
        service = new LocationService(redisTemplate, messagingTemplate, objectMapper);
        ReflectionTestUtils.setField(service, "geoKey", GEO_KEY);
        ReflectionTestUtils.setField(service, "metaKey", META_KEY);
        ReflectionTestUtils.setField(service, "statusKey", STATUS_KEY);
        ReflectionTestUtils.setField(service, "heartbeatTimeoutSeconds", TIMEOUT_SECONDS);

        lenient().when(redisTemplate.opsForGeo()).thenReturn(geoOps);
        lenient().when(redisTemplate.opsForHash()).thenReturn(hashOps);
        lenient().when(redisTemplate.opsForZSet()).thenReturn(zSetOps);
    }

    private static DriverLocationDetails details(UUID id, UUID tripId) {
        return new DriverLocationDetails(id, 41.0, 29.0, 90.0f, 30.0, tripId, Instant.parse("2026-01-01T10:00:00Z"));
    }

    private static GeoResult<RedisGeoCommands.GeoLocation<Object>> geoResult(UUID id, double distanceKm) {
        return new GeoResult<>(
                new RedisGeoCommands.GeoLocation<>(id.toString(), new Point(29.0, 41.0)),
                new Distance(distanceKm, Metrics.KILOMETERS));
    }

    // ---------- updateDriverLocation ----------

    @Test
    void updateDriverLocation_storesGeoMetaAndPublishesEvent() {
        UUID driverId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        DriverLocationPingRequest request = DriverLocationPingRequest.builder()
                .driverId(driverId)
                .latitude(41.0)
                .longitude(29.0)
                .bearing(120.0f)
                .speed(55.0)
                .activeTripId(tripId)
                .build();

        service.updateDriverLocation(request);

        ArgumentCaptor<Point> pointCaptor = ArgumentCaptor.forClass(Point.class);
        verify(geoOps).add(eq(GEO_KEY), pointCaptor.capture(), eq(driverId.toString()));
        assertEquals(29.0, pointCaptor.getValue().getX());
        assertEquals(41.0, pointCaptor.getValue().getY());

        ArgumentCaptor<Object> metaCaptor = ArgumentCaptor.forClass(Object.class);
        verify(hashOps).put(eq(META_KEY), eq(driverId.toString()), metaCaptor.capture());
        verify(hashOps).expire(eq(META_KEY), eq(Duration.ofSeconds(TIMEOUT_SECONDS)), eq(List.of(driverId.toString())));
        DriverLocationDetails stored = (DriverLocationDetails) metaCaptor.getValue();
        assertEquals(driverId, stored.driverId());
        assertEquals(41.0, stored.latitude());
        assertEquals(29.0, stored.longitude());
        assertEquals(120.0f, stored.bearing());
        assertEquals(55.0, stored.speed());
        assertEquals(tripId, stored.activeTripId());

        ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);
        verify(messagingTemplate).convertAndSend(eq("/topic/drivers/" + driverId), eventCaptor.capture());
        verify(messagingTemplate).convertAndSend(eq("/topic/trips/" + tripId + "/driver-location"), eq(eventCaptor.getValue()));
        DriverLocationEvent event = (DriverLocationEvent) eventCaptor.getValue();
        assertEquals(driverId, event.driverId());
        assertEquals(41.0, event.latitude());
        assertEquals(29.0, event.longitude());
        assertEquals(120.0f, event.bearing());
        assertEquals(55.0, event.speed());
        assertEquals(tripId, event.activeTripId());
        assertEquals(stored.lastSeen(), event.timestamp());
    }

    @Test
    void updateDriverLocation_defaultsBearingAndSpeedToZeroWhenNull() {
        UUID driverId = UUID.randomUUID();
        DriverLocationPingRequest request = DriverLocationPingRequest.builder()
                .driverId(driverId)
                .latitude(10.0)
                .longitude(20.0)
                .build();

        service.updateDriverLocation(request);

        ArgumentCaptor<Object> metaCaptor = ArgumentCaptor.forClass(Object.class);
        verify(hashOps).put(eq(META_KEY), eq(driverId.toString()), metaCaptor.capture());
        verify(hashOps).expire(eq(META_KEY), eq(Duration.ofSeconds(TIMEOUT_SECONDS)), eq(List.of(driverId.toString())));
        DriverLocationDetails stored = (DriverLocationDetails) metaCaptor.getValue();
        assertEquals(0.0f, stored.bearing());
        assertEquals(0.0, stored.speed());
        assertNull(stored.activeTripId());

        ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);
        verify(messagingTemplate).convertAndSend(eq("/topic/drivers/" + driverId), eventCaptor.capture());
        verify(messagingTemplate, never()).convertAndSend(org.mockito.ArgumentMatchers.startsWith("/topic/trips/"), any(Object.class));
        DriverLocationEvent event = (DriverLocationEvent) eventCaptor.getValue();
        assertEquals(0.0f, event.bearing());
        assertEquals(0.0, event.speed());
    }

    // ---------- getNearbyDrivers ----------

    @Test
    void getNearbyDrivers_buildsRadiusQueryFromParameters() {
        when(geoOps.radius(eq(GEO_KEY), any(Circle.class), any(RedisGeoCommands.GeoRadiusCommandArgs.class)))
                .thenReturn(null);

        service.getNearbyDrivers(41.0, 29.0, 3.0, 7);

        ArgumentCaptor<Circle> circleCaptor = ArgumentCaptor.forClass(Circle.class);
        ArgumentCaptor<RedisGeoCommands.GeoRadiusCommandArgs> argsCaptor =
                ArgumentCaptor.forClass(RedisGeoCommands.GeoRadiusCommandArgs.class);
        verify(geoOps).radius(eq(GEO_KEY), circleCaptor.capture(), argsCaptor.capture());

        Circle circle = circleCaptor.getValue();
        assertEquals(29.0, circle.getCenter().getX());
        assertEquals(41.0, circle.getCenter().getY());
        assertEquals(3.0, circle.getRadius().getValue());
        assertEquals(Metrics.KILOMETERS.getMultiplier(), circle.getRadius().getMetric().getMultiplier());

        RedisGeoCommands.GeoRadiusCommandArgs args = argsCaptor.getValue();
        assertEquals(7L, args.getLimit());
        assertTrue(args.getFlags().contains(RedisGeoCommands.GeoRadiusCommandArgs.Flag.WITHCOORD));
        assertTrue(args.getFlags().contains(RedisGeoCommands.GeoRadiusCommandArgs.Flag.WITHDIST));
        assertEquals("ASC", String.valueOf(args.getSortDirection()));
    }

    @Test
    void getNearbyDrivers_whenResultsNull_returnsEmptyList() {
        when(geoOps.radius(eq(GEO_KEY), any(Circle.class), any(RedisGeoCommands.GeoRadiusCommandArgs.class)))
                .thenReturn(null);

        assertTrue(service.getNearbyDrivers(1.0, 2.0, 5.0, 10).isEmpty());
    }

    @Test
    void getNearbyDrivers_whenResultsEmpty_returnsEmptyList() {
        when(geoOps.radius(eq(GEO_KEY), any(Circle.class), any(RedisGeoCommands.GeoRadiusCommandArgs.class)))
                .thenReturn(new GeoResults<>(List.of()));

        assertTrue(service.getNearbyDrivers(1.0, 2.0, 5.0, 10).isEmpty());
    }

    @Test
    void getNearbyDrivers_returnsOnlyIdleDrivers_andMapsFields() {
        UUID idle = UUID.randomUUID();
        UUID busy = UUID.randomUUID();
        when(geoOps.radius(eq(GEO_KEY), any(Circle.class), any(RedisGeoCommands.GeoRadiusCommandArgs.class)))
                .thenReturn(new GeoResults<>(List.of(geoResult(idle, 0.5), geoResult(busy, 1.5))));
        when(hashOps.get(META_KEY, idle.toString())).thenReturn(details(idle, null));
        when(hashOps.get(META_KEY, busy.toString())).thenReturn(details(busy, UUID.randomUUID()));
        when(hashOps.get(STATUS_KEY, idle.toString())).thenReturn(DriverStatus.AVAILABLE.name());
        when(hashOps.get(STATUS_KEY, busy.toString())).thenReturn(DriverStatus.AVAILABLE.name());

        List<NearbyDriverResponse> result = service.getNearbyDrivers(41.0, 29.0, 5.0, 10);

        assertEquals(1, result.size());
        NearbyDriverResponse response = result.getFirst();
        assertEquals(idle, response.driverId());
        assertEquals(41.0, response.latitude());
        assertEquals(29.0, response.longitude());
        assertEquals(0.5, response.distanceKm());
        assertEquals(90.0f, response.bearing());
        assertEquals(30.0, response.speed());
        assertEquals(Instant.parse("2026-01-01T10:00:00Z"), response.lastSeen());
        verify(zSetOps, never()).remove(any(), any());
    }

    @Test
    void getNearbyDrivers_preservesResultOrder() {
        UUID near = UUID.randomUUID();
        UUID far = UUID.randomUUID();
        when(geoOps.radius(eq(GEO_KEY), any(Circle.class), any(RedisGeoCommands.GeoRadiusCommandArgs.class)))
                .thenReturn(new GeoResults<>(List.of(geoResult(near, 0.2), geoResult(far, 2.0))));
        when(hashOps.get(META_KEY, near.toString())).thenReturn(details(near, null));
        when(hashOps.get(META_KEY, far.toString())).thenReturn(details(far, null));
        when(hashOps.get(STATUS_KEY, near.toString())).thenReturn(DriverStatus.AVAILABLE.name());
        when(hashOps.get(STATUS_KEY, far.toString())).thenReturn(DriverStatus.AVAILABLE.name());

        List<NearbyDriverResponse> result = service.getNearbyDrivers(41.0, 29.0, 5.0, 10);

        assertEquals(2, result.size());
        assertEquals(near, result.get(0).driverId());
        assertEquals(far, result.get(1).driverId());
    }

    @Test
    void getNearbyDrivers_removesStaleDriversWithoutMetadata() {
        UUID stale = UUID.randomUUID();
        when(geoOps.radius(eq(GEO_KEY), any(Circle.class), any(RedisGeoCommands.GeoRadiusCommandArgs.class)))
                .thenReturn(new GeoResults<>(List.of(geoResult(stale, 0.5))));
        when(hashOps.get(META_KEY, stale.toString())).thenReturn(null);

        List<NearbyDriverResponse> result = service.getNearbyDrivers(41.0, 29.0, 5.0, 10);

        assertTrue(result.isEmpty());
        verify(zSetOps).remove(GEO_KEY, stale.toString());
    }

    @Test
    void getNearbyDrivers_removesStaleDriversWithInvalidMetadata() {
        UUID stale = UUID.randomUUID();
        when(geoOps.radius(eq(GEO_KEY), any(Circle.class), any(RedisGeoCommands.GeoRadiusCommandArgs.class)))
                .thenReturn(new GeoResults<>(List.of(geoResult(stale, 0.5))));
        when(hashOps.get(META_KEY, stale.toString())).thenReturn("invalid metadata");

        List<NearbyDriverResponse> result = service.getNearbyDrivers(41.0, 29.0, 5.0, 10);

        assertTrue(result.isEmpty());
        verify(zSetOps).remove(GEO_KEY, stale.toString());
    }

    @Test
    void getNearbyDrivers_skipsDriversWhoseStatusIsNotAvailable() {
        UUID onTrip = UUID.randomUUID();
        UUID missingStatus = UUID.randomUUID();
        UUID offline = UUID.randomUUID();
        when(geoOps.radius(eq(GEO_KEY), any(Circle.class), any(RedisGeoCommands.GeoRadiusCommandArgs.class)))
                .thenReturn(new GeoResults<>(List.of(
                        geoResult(onTrip, 0.4), geoResult(missingStatus, 0.8), geoResult(offline, 1.2))));
        when(hashOps.get(META_KEY, onTrip.toString())).thenReturn(details(onTrip, null));
        when(hashOps.get(META_KEY, missingStatus.toString())).thenReturn(details(missingStatus, null));
        when(hashOps.get(META_KEY, offline.toString())).thenReturn(details(offline, null));
        when(hashOps.get(STATUS_KEY, onTrip.toString())).thenReturn(DriverStatus.ON_TRIP.name());
        when(hashOps.get(STATUS_KEY, offline.toString())).thenReturn(DriverStatus.OFFLINE.name());
        when(hashOps.get(STATUS_KEY, missingStatus.toString())).thenReturn(null);

        List<NearbyDriverResponse> result = service.getNearbyDrivers(41.0, 29.0, 5.0, 10);

        assertTrue(result.isEmpty());
        verify(zSetOps, never()).remove(any(), any());
    }

    // ---------- getDriverLocation ----------

    @Test
    void getDriverLocation_whenMetadataExists_returnsIt() {
        UUID driverId = UUID.randomUUID();
        DriverLocationDetails stored = details(driverId, UUID.randomUUID());
        when(hashOps.get(META_KEY, driverId.toString())).thenReturn(stored);

        Optional<DriverLocationDetails> result = service.getDriverLocation(driverId);

        assertTrue(result.isPresent());
        assertEquals(stored, result.get());
        verify(geoOps, never()).position(any(), any(Object[].class));
    }

    @Test
    void getDriverLocation_whenMetadataMissing_fallsBackToGeoPosition() {
        UUID driverId = UUID.randomUUID();
        when(hashOps.get(META_KEY, driverId.toString())).thenReturn(null);
        when(geoOps.position(GEO_KEY, driverId.toString())).thenReturn(List.of(new Point(29.5, 41.5)));

        Optional<DriverLocationDetails> result = service.getDriverLocation(driverId);

        assertTrue(result.isPresent());
        DriverLocationDetails fallback = result.get();
        assertEquals(driverId, fallback.driverId());
        assertEquals(41.5, fallback.latitude());
        assertEquals(29.5, fallback.longitude());
        assertEquals(0.0f, fallback.bearing());
        assertEquals(0.0, fallback.speed());
        assertNull(fallback.activeTripId());
        assertNull(fallback.lastSeen());
    }

    @Test
    void getDriverLocation_whenMetadataIsWrongType_fallsBackToGeoPosition() {
        UUID driverId = UUID.randomUUID();
        when(hashOps.get(META_KEY, driverId.toString())).thenReturn("garbage");
        when(geoOps.position(GEO_KEY, driverId.toString())).thenReturn(List.of(new Point(1.0, 2.0)));

        Optional<DriverLocationDetails> result = service.getDriverLocation(driverId);

        assertTrue(result.isPresent());
        assertEquals(2.0, result.get().latitude());
        assertEquals(1.0, result.get().longitude());
    }

    @Test
    void getDriverLocation_whenNothingStored_returnsEmpty() {
        UUID driverId = UUID.randomUUID();
        when(hashOps.get(META_KEY, driverId.toString())).thenReturn(null);
        when(geoOps.position(GEO_KEY, driverId.toString())).thenReturn(null);

        assertTrue(service.getDriverLocation(driverId).isEmpty());
    }

    @Test
    void getDriverLocation_whenPositionListEmpty_returnsEmpty() {
        UUID driverId = UUID.randomUUID();
        when(hashOps.get(META_KEY, driverId.toString())).thenReturn(null);
        when(geoOps.position(GEO_KEY, driverId.toString())).thenReturn(List.of());

        assertTrue(service.getDriverLocation(driverId).isEmpty());
    }

    @Test
    void getDriverLocation_whenPositionIsNullEntry_returnsEmpty() {
        UUID driverId = UUID.randomUUID();
        when(hashOps.get(META_KEY, driverId.toString())).thenReturn(null);
        when(geoOps.position(GEO_KEY, driverId.toString())).thenReturn(java.util.Collections.singletonList(null));

        assertTrue(service.getDriverLocation(driverId).isEmpty());
    }

    // ---------- setDriverOffline ----------

    @Test
    void setDriverOffline_removesGeoEntryAndMetadata() {
        UUID driverId = UUID.randomUUID();

        service.setDriverOffline(driverId);

        verify(zSetOps).remove(GEO_KEY, driverId.toString());
        verify(hashOps).delete(META_KEY, driverId.toString());
        verify(hashOps).delete(STATUS_KEY, driverId.toString());
    }

    @Test
    void setDriverActiveTrip_whenMetadataMissing_stillPersistsStatus() {
        UUID driverId = UUID.randomUUID();
        DriverStatusEvent event = new DriverStatusEvent(UUID.randomUUID(), driverId,
                UUID.randomUUID(), DriverStatus.ON_TRIP);
        when(hashOps.get(META_KEY, driverId.toString())).thenReturn(null);

        assertDoesNotThrow(() -> service.setDriverActiveTrip(event));

        verify(hashOps).put(STATUS_KEY, driverId.toString(), DriverStatus.ON_TRIP.name());
        verify(hashOps, never()).put(eq(META_KEY), eq(driverId.toString()), any());
    }

    @Test
    void setDriverActiveTrip_withOfflineStatus_evictsGeoMetaAndStatus() {
        UUID driverId = UUID.randomUUID();
        DriverStatusEvent event = new DriverStatusEvent(UUID.randomUUID(), driverId,
                UUID.randomUUID(), DriverStatus.OFFLINE);

        service.setDriverActiveTrip(event);

        verify(zSetOps).remove(GEO_KEY, driverId.toString());
        verify(hashOps).delete(META_KEY, driverId.toString());
        verify(hashOps).delete(STATUS_KEY, driverId.toString());
        verify(hashOps, never()).put(any(), any(), any());
    }

    @Test
    void setDriverActiveTrip_ignoresInvalidEvent() {
        service.setDriverActiveTrip(null);
        service.setDriverActiveTrip(new DriverStatusEvent(UUID.randomUUID(), null, null, DriverStatus.AVAILABLE));
        service.setDriverActiveTrip(new DriverStatusEvent(UUID.randomUUID(), UUID.randomUUID(), null, null));

        verifyNoInteractions(hashOps, zSetOps, geoOps);
    }

    @Test
    void setDriverActiveTrip_whenMetadataExists_updatesTripAndPreservesLocation() {
        UUID driverId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        DriverLocationDetails existing = details(driverId, null);
        DriverStatusEvent event = new DriverStatusEvent(UUID.randomUUID(), driverId,
                tripId, DriverStatus.ON_TRIP);
        when(hashOps.get(META_KEY, driverId.toString())).thenReturn(existing);

        service.setDriverActiveTrip(event);

        verify(hashOps).put(STATUS_KEY, driverId.toString(), DriverStatus.ON_TRIP.name());
        ArgumentCaptor<Object> updatedCaptor = ArgumentCaptor.forClass(Object.class);
        verify(hashOps).put(eq(META_KEY), eq(driverId.toString()), updatedCaptor.capture());
        verify(hashOps).expire(eq(META_KEY), eq(Duration.ofSeconds(TIMEOUT_SECONDS)), eq(List.of(driverId.toString())));
        DriverLocationDetails updated = (DriverLocationDetails) updatedCaptor.getValue();
        assertEquals(tripId, updated.activeTripId());
        assertEquals(existing.latitude(), updated.latitude());
        assertEquals(existing.longitude(), updated.longitude());
        assertEquals(existing.lastSeen(), updated.lastSeen());
    }

    @Test
    void setDriverActiveTrip_withAvailableStatus_clearsActiveTrip() {
        UUID driverId = UUID.randomUUID();
        DriverLocationDetails existing = details(driverId, UUID.randomUUID());
        DriverStatusEvent event = new DriverStatusEvent(UUID.randomUUID(), driverId,
                null, DriverStatus.AVAILABLE);
        when(hashOps.get(META_KEY, driverId.toString())).thenReturn(existing);

        service.setDriverActiveTrip(event);

        verify(hashOps).put(STATUS_KEY, driverId.toString(), DriverStatus.AVAILABLE.name());
        ArgumentCaptor<Object> updatedCaptor = ArgumentCaptor.forClass(Object.class);
        verify(hashOps).put(eq(META_KEY), eq(driverId.toString()), updatedCaptor.capture());
        DriverLocationDetails updated = (DriverLocationDetails) updatedCaptor.getValue();
        assertNull(updated.activeTripId());
        assertEquals(existing.latitude(), updated.latitude());
    }

    @Test
    void notifyDriverOffer_sendsOfferToDriversPrivateUserQueue() throws Exception {
        UUID driverId = UUID.randomUUID();
        DriverOfferEvent event = new DriverOfferEvent(UUID.randomUUID(), UUID.randomUUID(), driverId,
                125.0, Instant.parse("2026-12-03T10:00:20Z"));

        service.notifyDriverOffer(objectMapper.writeValueAsString(event));

        verify(messagingTemplate).convertAndSendToUser(driverId.toString(), "/queue/offers", event);
    }

    @Test
    void notifyDriverOffer_ignoresMalformedPayload() {
        assertDoesNotThrow(() -> service.notifyDriverOffer("not-json"));

        verifyNoInteractions(messagingTemplate);
    }

    @Test
    void notifyDriverOffer_ignoresEventWithoutDriverOrOffer() throws Exception {
        Instant expiresAt = Instant.parse("2026-12-03T10:00:20Z");
        String missingDriver = objectMapper.writeValueAsString(
                new DriverOfferEvent(UUID.randomUUID(), UUID.randomUUID(), null, 10.0, expiresAt));
        String missingOffer = objectMapper.writeValueAsString(
                new DriverOfferEvent(null, UUID.randomUUID(), UUID.randomUUID(), 10.0, expiresAt));

        service.notifyDriverOffer(missingDriver);
        service.notifyDriverOffer(missingOffer);

        verifyNoInteractions(messagingTemplate);
    }

    // ---------- availability seeding ----------

    @Test
    void updateDriverLocation_seedsAvailableWhenStatusIsMissing() {
        UUID driverId = UUID.randomUUID();
        DriverLocationPingRequest request = DriverLocationPingRequest.builder()
                .driverId(driverId).latitude(41.0).longitude(29.0).build();

        service.updateDriverLocation(request);

        verify(hashOps).put(STATUS_KEY, driverId.toString(), DriverStatus.AVAILABLE.name());
        verify(hashOps).expire(STATUS_KEY, Duration.ofSeconds(TIMEOUT_SECONDS), List.of(driverId.toString()));
    }

    @Test
    void updateDriverLocation_doesNotOverwriteExistingStatus() {
        UUID driverId = UUID.randomUUID();
        DriverLocationPingRequest request = DriverLocationPingRequest.builder()
                .driverId(driverId).latitude(41.0).longitude(29.0).build();
        when(hashOps.get(STATUS_KEY, driverId.toString())).thenReturn(DriverStatus.ON_TRIP.name());

        service.updateDriverLocation(request);

        verify(hashOps, never()).put(STATUS_KEY, driverId.toString(), DriverStatus.AVAILABLE.name());
        verify(hashOps).expire(STATUS_KEY, Duration.ofSeconds(TIMEOUT_SECONDS), List.of(driverId.toString()));
    }

    @Test
    void updateDriverLocation_doesNotSeedAvailabilityWhileOnTrip() {
        UUID driverId = UUID.randomUUID();
        DriverLocationPingRequest request = DriverLocationPingRequest.builder()
                .driverId(driverId).latitude(41.0).longitude(29.0)
                .activeTripId(UUID.randomUUID()).build();

        service.updateDriverLocation(request);

        verify(hashOps, never()).put(STATUS_KEY, driverId.toString(), DriverStatus.AVAILABLE.name());
    }

    @Test
    void notifyTripUpdate_sendsToCustomersPrivateQueue() throws Exception {
        UUID customerId = UUID.randomUUID();
        TripNotificationEvent event = new TripNotificationEvent(UUID.randomUUID(), UUID.randomUUID(),
                customerId, UUID.randomUUID(), "DRIVER_ASSIGNED", Instant.parse("2026-12-03T10:00:20Z"));

        service.notifyTripUpdate(objectMapper.writeValueAsString(event));

        verify(messagingTemplate).convertAndSendToUser(customerId.toString(), "/queue/trips", event);
    }

    @Test
    void notifyTripUpdate_ignoresMalformedPayload() {
        assertDoesNotThrow(() -> service.notifyTripUpdate("not-json"));

        verifyNoInteractions(messagingTemplate);
    }

    @Test
    void notifyTripUpdate_ignoresEventWithoutTripOrCustomer() throws Exception {
        String missingCustomer = objectMapper.writeValueAsString(
                new TripNotificationEvent(UUID.randomUUID(), UUID.randomUUID(), null, null, "STARTED", Instant.now()));
        String missingTrip = objectMapper.writeValueAsString(
                new TripNotificationEvent(UUID.randomUUID(), null, UUID.randomUUID(), null, "STARTED", Instant.now()));

        service.notifyTripUpdate(missingCustomer);
        service.notifyTripUpdate(missingTrip);

        verifyNoInteractions(messagingTemplate);
    }

    @Test
    void setDriverActiveTrip_refreshesStatusTtl() {
        UUID driverId = UUID.randomUUID();
        DriverStatusEvent event = new DriverStatusEvent(UUID.randomUUID(), driverId, null, DriverStatus.AVAILABLE);

        service.setDriverActiveTrip(event);

        verify(hashOps).put(STATUS_KEY, driverId.toString(), DriverStatus.AVAILABLE.name());
        verify(hashOps).expire(STATUS_KEY, Duration.ofSeconds(TIMEOUT_SECONDS), List.of(driverId.toString()));
    }
}

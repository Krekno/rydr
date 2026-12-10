package com.krekno.locationservice.service;

import com.krekno.locationservice.dto.DriverLocationDetails;
import com.krekno.locationservice.dto.DriverLocationEvent;
import com.krekno.locationservice.dto.DriverLocationPingRequest;
import com.krekno.locationservice.dto.NearbyDriverResponse;
import com.krekno.locationservice.dto.enums.DriverStatus;
import com.krekno.locationservice.dto.event.DriverStatusEvent;
import com.krekno.locationservice.dto.event.DriverOfferEvent;
import com.krekno.locationservice.dto.event.TripNotificationEvent;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.NonNull;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.geo.*;
import org.springframework.data.redis.connection.RedisGeoCommands;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class LocationService {

    private final RedisTemplate<String, Object> redisTemplate;
    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;

    @Value("${location.geo-key:rydr:drivers:geo}")
    private String geoKey;

    @Value("${location.meta-key:rydr:drivers:meta}")
    private String metaKey;

    @Value("${location.status-key:rydr:drivers:status}")
    private String statusKey;

    @Value("${location.heartbeat-timeout-seconds:60}")
    private long heartbeatTimeoutSeconds;

    public void updateDriverLocation(DriverLocationPingRequest request) {
        String driverIdStr = request.driverId().toString();
        Instant now = Instant.now();

        Point point = new Point(request.longitude(), request.latitude());
        redisTemplate.opsForGeo().add(geoKey, point, driverIdStr);

        DriverLocationDetails details = new DriverLocationDetails(
                request.driverId(),
                request.latitude(),
                request.longitude(),
                request.bearing() != null ? request.bearing() : 0.0f,
                request.speed() != null ? request.speed() : 0.0,
                request.activeTripId(),
                now);

        redisTemplate.opsForHash().put(metaKey, driverIdStr, details);
        redisTemplate.opsForHash().expire(metaKey, Duration.ofSeconds(heartbeatTimeoutSeconds), List.of(driverIdStr));

        // Seed availability for drivers that were online before a Redis/location-service restart.
        // A driver that is on a trip pings with activeTripId and must not be made available here.
        Object currentStatus = redisTemplate.opsForHash().get(statusKey, driverIdStr);
        if (currentStatus == null && request.activeTripId() == null) {
            redisTemplate.opsForHash().put(statusKey, driverIdStr, DriverStatus.AVAILABLE.name());
        }
        redisTemplate.opsForHash().expire(statusKey, Duration.ofSeconds(heartbeatTimeoutSeconds), List.of(driverIdStr));

        DriverLocationEvent event = new DriverLocationEvent(request.driverId(),
                request.latitude(),
                request.longitude(),
                details.bearing(),
                details.speed(),
                request.activeTripId(),
                now);

        messagingTemplate.convertAndSend("/topic/drivers/" + driverIdStr, event);

        if (request.activeTripId() != null) {
            messagingTemplate.convertAndSend("/topic/trips/" + request.activeTripId() + "/driver-location", event);
        }

        log.debug("Updated location for driver: {} (lat: {}, lon: {})", driverIdStr, request.latitude(), request.longitude());
    }

    public List<NearbyDriverResponse> getNearbyDrivers(double latitude, double longitude, double radiusKm, int limit) {
        Point center = new Point(longitude, latitude);
        Distance distance = new Distance(radiusKm, Metrics.KILOMETERS);
        Circle circle = new Circle(center, distance);

        RedisGeoCommands.GeoRadiusCommandArgs args = RedisGeoCommands.GeoRadiusCommandArgs.newGeoRadiusArgs()
                .includeCoordinates()
                .includeDistance()
                .sortAscending()
                .limit(limit);

        GeoResults<RedisGeoCommands.GeoLocation<Object>> results = redisTemplate.opsForGeo().radius(geoKey, circle, args);
        if (results == null || results.getContent().isEmpty()) {
            return Collections.emptyList();
        }

        List<NearbyDriverResponse> nearbyDrivers = new ArrayList<>();

        for (GeoResult<RedisGeoCommands.GeoLocation<Object>> result : results) {
            String driverIdStr = result.getContent().getName().toString();

            Object metadata = redisTemplate.opsForHash().get(metaKey, driverIdStr);
            if (!(metadata instanceof DriverLocationDetails(
                    UUID driverId,
                    Double latitude1,
                    Double longitude1,
                    Float bearing,
                    Double speed,
                    UUID activeTripId,
                    Instant lastSeen
            ))) {
                redisTemplate.opsForZSet().remove(geoKey, driverIdStr);
                continue;
            }

            Object status = redisTemplate.opsForHash().get(statusKey, driverIdStr);
            if (DriverStatus.AVAILABLE.name().equals(status) && activeTripId == null) {
                NearbyDriverResponse nearbyDriverResponse = new NearbyDriverResponse(
                        driverId,
                        latitude1,
                        longitude1,
                        result.getDistance().getValue(),
                        bearing,
                        speed,
                        lastSeen);

                nearbyDrivers.add(nearbyDriverResponse);
            }
        }

        return nearbyDrivers;
    }

    public Optional<DriverLocationDetails> getDriverLocation(UUID driverId) {
        Object metaObj = redisTemplate.opsForHash().get(metaKey, driverId.toString());
        if (metaObj instanceof DriverLocationDetails details) {
            return Optional.of(details);
        }

        List<Point> positions = redisTemplate.opsForGeo().position(geoKey, driverId.toString());
        if (positions != null && !positions.isEmpty() && positions.getFirst() != null) {
            Point p = positions.getFirst();
            // The metadata hash (the only source of a real lastSeen) has expired, so report the
            // position but do not pretend it was observed just now.
            return Optional.of(DriverLocationDetails.builder()
                    .driverId(driverId)
                    .latitude(p.getY())
                    .longitude(p.getX())
                    .bearing(0.0f)
                    .speed(0.0)
                    .lastSeen(null)
                    .build());
        }

        return Optional.empty();
    }

    public void setDriverOffline(UUID driverId) {
        String driverIdStr = driverId.toString();
        redisTemplate.opsForZSet().remove(geoKey, driverIdStr);
        redisTemplate.opsForHash().delete(metaKey, driverIdStr);
        redisTemplate.opsForHash().delete(statusKey, driverIdStr);
        log.info("Driver {} is now OFFLINE and removed from location index", driverIdStr);
    }

    @KafkaListener(topics = "driver-status", groupId = "location-service-driver-status-updater")
    public void setDriverActiveTrip(DriverStatusEvent event) {
        if (event == null || event.driverId() == null || event.status() == null) {
            log.warn("Ignoring invalid driver-status event: {}", event);
            return;
        }
        String driverIdStr = event.driverId().toString();
        if (event.status() == DriverStatus.OFFLINE) {
            setDriverOffline(event.driverId());
            return;
        }

        redisTemplate.opsForHash().put(statusKey, driverIdStr, event.status().name());
        redisTemplate.opsForHash().expire(statusKey, Duration.ofSeconds(heartbeatTimeoutSeconds), List.of(driverIdStr));
        Object metadata = redisTemplate.opsForHash().get(metaKey, driverIdStr);
        if (!(metadata instanceof DriverLocationDetails details)) {
            log.debug("Saved status for driver {} without a current location heartbeat", event.driverId());
            return;
        }

        DriverLocationDetails updated = getUpdated(event, details);
        redisTemplate.opsForHash().put(metaKey, driverIdStr, updated);
        redisTemplate.opsForHash().expire(metaKey, Duration.ofSeconds(heartbeatTimeoutSeconds), List.of(driverIdStr));
    }

    @KafkaListener(topics = "driver-offer-created", groupId = "location-service-driver-offers",
            properties = {
                    "value.deserializer=org.apache.kafka.common.serialization.StringDeserializer",
                    "auto.offset.reset=latest"
            })
    public void notifyDriverOffer(String payload) {
        try {
            DriverOfferEvent event = objectMapper.readValue(payload, DriverOfferEvent.class);
            if (event.driverId() == null || event.offerId() == null) return;
            messagingTemplate.convertAndSendToUser(event.driverId().toString(), "/queue/offers", event);
        } catch (Exception e) {
            log.error("Failed to deliver driver offer notification", e);
        }
    }

    @KafkaListener(topics = "trip-notifications", groupId = "location-service-trip-notifications",
            properties = {
                    "value.deserializer=org.apache.kafka.common.serialization.StringDeserializer",
                    "auto.offset.reset=latest"
            })
    public void notifyTripUpdate(String payload) {
        try {
            TripNotificationEvent event = objectMapper.readValue(payload, TripNotificationEvent.class);
            if (event.customerId() == null || event.tripId() == null) return;
            messagingTemplate.convertAndSendToUser(event.customerId().toString(), "/queue/trips", event);
        } catch (Exception e) {
            log.error("Failed to deliver trip notification", e);
        }
    }

    private static @NonNull DriverLocationDetails getUpdated(DriverStatusEvent event, DriverLocationDetails details) {
        DriverLocationDetails updated;
        if (event.status().equals(DriverStatus.AVAILABLE)) {
            updated = new DriverLocationDetails(
                    details.driverId(),
                    details.latitude(),
                    details.longitude(),
                    details.bearing(),
                    details.speed(),
                    null,
                    details.lastSeen()
            );

        } else {
            updated = new DriverLocationDetails(
                    details.driverId(),
                    details.latitude(),
                    details.longitude(),
                    details.bearing(),
                    details.speed(),
                    event.tripId(),
                    details.lastSeen()
            );

        }
        return updated;
    }
}


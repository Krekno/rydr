
package com.krekno.matchingservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krekno.matchingservice.client.LocationClient;
import com.krekno.matchingservice.dto.NearbyDriverResponse;
import com.krekno.matchingservice.dto.OsrmResponse;
import com.krekno.matchingservice.dto.event.TripCreatedEvent;
import com.krekno.matchingservice.dto.event.TripCandidatesEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

@Service
@RequiredArgsConstructor
@Slf4j
public class MatchingService {

    private final LocationClient locationClient;
    private final OsrmService osrmService;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    @KafkaListener(topics = "trip-created", groupId = "driver-matching")
    public void matchDriver(TripCreatedEvent event) {
        if (event == null || event.tripId() == null || event.lat() == null || event.lon() == null) {
            log.warn("Ignoring invalid trip-created event: {}", event);
            return;
        }

        List<NearbyDriverResponse> nearbyDrivers =
                locationClient.getNearbyDrivers(
                        event.lat(),
                        event.lon(),
                        5,
                        10
                );

        if (nearbyDrivers == null || nearbyDrivers.isEmpty()) {
            log.warn("No nearby drivers found for trip {}", event.tripId());
            publishCandidates(event, List.of());
            return;
        }

        record Candidate(
                NearbyDriverResponse driver,
                OsrmResponse.Route route
        ) {}

        List<Candidate> candidates = nearbyDrivers.parallelStream()
                .map(driver -> {
                    try {
                        OsrmResponse.Route route = osrmService.calculateRoute(
                                driver.latitude(),
                                driver.longitude(),
                                event.lat(),
                                event.lon()
                        );

                        return route == null ? null : new Candidate(driver, route);

                    } catch (Exception e) {
                        log.warn(
                                "Failed to calculate route for driver {}",
                                driver.driverId(),
                                e
                        );
                        return null;
                    }
                })
                .filter(Objects::nonNull)
                .toList();

        Candidate fastest = candidates.stream()
                .min(Comparator.comparingDouble(
                        candidate -> candidate.route().duration()
                ))
                .orElse(null);

        if (fastest == null) {
            log.warn("No valid routes found for trip {}", event.tripId());
            publishCandidates(event, List.of());
            return;
        }

        List<TripCandidatesEvent.Candidate> rankedCandidates = candidates.stream()
                .sorted(Comparator.comparingDouble(candidate -> candidate.route().duration()))
                .map(candidate -> new TripCandidatesEvent.Candidate(
                        candidate.driver().driverId(), candidate.route().duration()))
                .toList();

        publishCandidates(event, rankedCandidates);
        log.info("Published {} ranked candidates for trip {} (fastest ETA {} seconds)",
                rankedCandidates.size(), event.tripId(), fastest.route().duration());
    }

    private void publishCandidates(TripCreatedEvent event, List<TripCandidatesEvent.Candidate> candidates) {
        try {
            String payload = objectMapper.writeValueAsString(new TripCandidatesEvent(event.tripId(), candidates));
            // Wait for the broker acknowledgement so a failed publish is retried by the Kafka
            // listener instead of being silently dropped (which would leave the trip unmatched).
            kafkaTemplate.send("driver-candidates", event.tripId().toString(), payload)
                    .get(10, TimeUnit.SECONDS);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize candidate list", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while publishing candidates for trip " + event.tripId(), e);
        } catch (ExecutionException | TimeoutException e) {
            throw new IllegalStateException("Failed to publish candidates for trip " + event.tripId(), e);
        }
    }
}

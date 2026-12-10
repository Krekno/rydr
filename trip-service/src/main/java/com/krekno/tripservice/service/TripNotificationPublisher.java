package com.krekno.tripservice.service;

import com.krekno.tripservice.dto.event.TripNotificationEvent;
import com.krekno.tripservice.entity.Trip;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TripNotificationPublisher {

    private final OutboxService outboxService;

    public void publish(Trip trip, String status) {
        outboxService.saveEvent(trip.getId(), "TripNotification", "trip-notifications",
                new TripNotificationEvent(
                        UUID.randomUUID(),
                        trip.getId(),
                        trip.getCustomerId(),
                        trip.getDriverId(),
                        status,
                        Instant.now()
                ));
    }
}

package com.krekno.tripservice.service;

import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.repository.TripRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
@RequiredArgsConstructor
public class RematchScheduler {

    private final TripRepository tripRepository;
    private final TripService tripService;

    @Value("${matching.rematch-delay-seconds:30}")
    private long rematchDelaySeconds;

    @Value("${matching.rematch-max-attempts:3}")
    private int rematchMaxAttempts;

    @Scheduled(fixedDelayString = "${matching.rematch-scan-delay-ms:5000}")
    public void retryNoDriverTrips() {
        Instant cutoff = Instant.now().minusSeconds(rematchDelaySeconds);
        tripRepository.findTop50ByStatusAndRematchAttemptsLessThanAndLastRematchAtBeforeOrderByLastRematchAtAsc(
                        TripStatus.NO_DRIVER_AVAILABLE, rematchMaxAttempts, cutoff)
                .forEach(trip -> tripService.retryMatching(trip.getId()));
    }
}

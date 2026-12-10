package com.krekno.tripservice.service;

import com.krekno.tripservice.entity.Trip;
import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.repository.TripRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RematchSchedulerTest {

    @Mock TripRepository tripRepository;
    @Mock TripService tripService;
    @InjectMocks RematchScheduler scheduler;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(scheduler, "rematchDelaySeconds", 30L);
        ReflectionTestUtils.setField(scheduler, "rematchMaxAttempts", 3);
    }

    @Test
    void retriesEveryEligibleTrip() {
        Trip first = Trip.builder().id(UUID.randomUUID()).status(TripStatus.NO_DRIVER_AVAILABLE).build();
        Trip second = Trip.builder().id(UUID.randomUUID()).status(TripStatus.NO_DRIVER_AVAILABLE).build();
        when(tripRepository.findTop50ByStatusAndRematchAttemptsLessThanAndLastRematchAtBeforeOrderByLastRematchAtAsc(
                eq(TripStatus.NO_DRIVER_AVAILABLE), eq(3), any(Instant.class)))
                .thenReturn(List.of(first, second));

        scheduler.retryNoDriverTrips();

        verify(tripService).retryMatching(first.getId());
        verify(tripService).retryMatching(second.getId());
    }

    @Test
    void doesNothingWhenNoTripsAreEligible() {
        when(tripRepository.findTop50ByStatusAndRematchAttemptsLessThanAndLastRematchAtBeforeOrderByLastRematchAtAsc(
                any(), anyInt(), any(Instant.class))).thenReturn(List.of());

        scheduler.retryNoDriverTrips();

        verifyNoInteractions(tripService);
    }
}

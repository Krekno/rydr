package com.krekno.tripservice.service;

import com.krekno.tripservice.repository.TripOfferRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OfferTimeoutSchedulerTest {

    @Mock TripOfferRepository offerRepository;
    @Mock DriverOfferService offerService;
    @InjectMocks OfferTimeoutScheduler scheduler;

    @Test
    void expireOffers_expiresEveryExpiredOfferId() {
        UUID first = UUID.randomUUID();
        UUID second = UUID.randomUUID();
        UUID third = UUID.randomUUID();
        when(offerRepository.findExpiredOfferIds(any(Instant.class))).thenReturn(List.of(first, second, third));

        scheduler.expireOffers();

        verify(offerService).expire(first);
        verify(offerService).expire(second);
        verify(offerService).expire(third);
    }

    @Test
    void expireOffers_whenNoneExpired_stillCleansExpiredReservations() {
        when(offerRepository.findExpiredOfferIds(any(Instant.class))).thenReturn(List.of());

        scheduler.expireOffers();

        verify(offerService).deleteExpiredReservations();
        verify(offerService, never()).expire(any());
    }
}

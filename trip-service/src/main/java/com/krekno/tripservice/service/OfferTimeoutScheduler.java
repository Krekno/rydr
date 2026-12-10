package com.krekno.tripservice.service;

import com.krekno.tripservice.repository.TripOfferRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import java.time.Instant;

@Component
@RequiredArgsConstructor
public class OfferTimeoutScheduler {
    private final TripOfferRepository offerRepository;
    private final DriverOfferService offerService;

    @Scheduled(fixedDelayString = "${matching.offer-scan-delay-ms:1000}")
    public void expireOffers() {
        for (var offerId : offerRepository.findExpiredOfferIds(Instant.now())) offerService.expire(offerId);
        offerService.deleteExpiredReservations();
    }
}

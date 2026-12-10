package com.krekno.userservice.service;

import com.krekno.userservice.dto.event.DriverStatusEvent;
import com.krekno.userservice.dto.event.RatingChangedEvent;
import com.krekno.userservice.entity.Driver;
import com.krekno.userservice.entity.User;
import com.krekno.userservice.entity.enums.DriverStatus;
import com.krekno.userservice.repository.DriverRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class KafkaListenerServiceTest {

    @Mock DriverRepository driverRepository;
    @InjectMocks KafkaListenerService service;

    private DriverStatusEvent event(UUID driverId, DriverStatus status) {
        return new DriverStatusEvent(UUID.randomUUID(), driverId, null, status);
    }

    @Test
    void updatesDriverFoundByUserId() {
        UUID userId = UUID.randomUUID();
        UUID driverId = UUID.randomUUID();
        Driver driver = Driver.builder().id(driverId).user(User.builder().id(userId).build())
                .status(DriverStatus.OFFLINE).build();
        when(driverRepository.findByUserId(userId)).thenReturn(Optional.of(driver));

        service.updateDriverStatus(event(userId, DriverStatus.AVAILABLE));

        assertEquals(DriverStatus.AVAILABLE, driver.getStatus());
        verify(driverRepository).save(driver);
    }

    @Test
    void fallsBackToDriverIdLookupWhenUserLookupMisses() {
        UUID driverId = UUID.randomUUID();
        Driver driver = Driver.builder().id(driverId).status(DriverStatus.OFFLINE).build();
        when(driverRepository.findByUserId(driverId)).thenReturn(Optional.empty());
        when(driverRepository.findById(driverId)).thenReturn(Optional.of(driver));

        service.updateDriverStatus(event(driverId, DriverStatus.ON_TRIP));

        assertEquals(DriverStatus.ON_TRIP, driver.getStatus());
        verify(driverRepository).save(driver);
    }

    @Test
    void ignoresUnknownDriver() {
        UUID driverId = UUID.randomUUID();
        when(driverRepository.findByUserId(driverId)).thenReturn(Optional.empty());
        when(driverRepository.findById(driverId)).thenReturn(Optional.empty());

        service.updateDriverStatus(event(driverId, DriverStatus.AVAILABLE));

        verify(driverRepository, never()).save(any());
    }

    @Test
    void updatesDriverRatingFromAggregateEvent() {
        UUID userId = UUID.randomUUID();
        Driver driver = Driver.builder().id(UUID.randomUUID()).user(User.builder().id(userId).build())
                .ratingAverage(5.0f).ratingCount(0).build();
        when(driverRepository.findByUserId(userId)).thenReturn(Optional.of(driver));

        service.updateDriverRating(new RatingChangedEvent(UUID.randomUUID(), userId, 4.25, 8));

        assertEquals(4.25f, driver.getRatingAverage(), 0.001f);
        assertEquals(8, driver.getRatingCount());
        verify(driverRepository).save(driver);
    }

    @Test
    void ignoresRatingEventForUnknownDriver() {
        UUID driverId = UUID.randomUUID();
        when(driverRepository.findByUserId(driverId)).thenReturn(Optional.empty());
        when(driverRepository.findById(driverId)).thenReturn(Optional.empty());

        service.updateDriverRating(new RatingChangedEvent(UUID.randomUUID(), driverId, 4.0, 1));

        verify(driverRepository, never()).save(any());
    }

    @Test
    void ignoresInvalidRatingEvent() {
        service.updateDriverRating(null);
        service.updateDriverRating(new RatingChangedEvent(UUID.randomUUID(), null, 4.0, 1));

        verifyNoInteractions(driverRepository);
    }

    @Test
    void ignoresInvalidEventsWithoutHittingTheRepository() {
        service.updateDriverStatus(null);
        service.updateDriverStatus(new DriverStatusEvent(UUID.randomUUID(), null, null, DriverStatus.AVAILABLE));
        service.updateDriverStatus(new DriverStatusEvent(UUID.randomUUID(), UUID.randomUUID(), null, null));

        verifyNoInteractions(driverRepository);
    }
}

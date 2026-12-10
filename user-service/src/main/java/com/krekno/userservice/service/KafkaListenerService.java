package com.krekno.userservice.service;

import com.krekno.userservice.dto.event.DriverStatusEvent;
import com.krekno.userservice.dto.event.RatingChangedEvent;
import com.krekno.userservice.entity.Driver;
import com.krekno.userservice.repository.DriverRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class KafkaListenerService {

    private final DriverRepository driverRepository;

    @Transactional
    @KafkaListener(topics = "driver-status", groupId = "DriverStatus")
    public void updateDriverStatus(DriverStatusEvent driverStatusEvent) {
        if (driverStatusEvent == null || driverStatusEvent.driverId() == null || driverStatusEvent.status() == null) {
            log.warn("Ignoring invalid driver-status event: {}", driverStatusEvent);
            return;
        }

        Driver driver = driverRepository.findByUserId(driverStatusEvent.driverId())
                .or(() -> driverRepository.findById(driverStatusEvent.driverId()))
                .orElse(null);

        if (driver == null) {
            log.warn("Driver not found for driver-status event driverId={}", driverStatusEvent.driverId());
            return;
        }

        driver.setStatus(driverStatusEvent.status());
        driverRepository.save(driver);
    }

    @Transactional
    @KafkaListener(topics = "rating-changed", groupId = "user-service-rating-changed",
            properties = {
                    "spring.json.value.default.type=com.krekno.userservice.dto.event.RatingChangedEvent"
            })
    public void updateDriverRating(RatingChangedEvent event) {
        if (event == null || event.driverId() == null) {
            log.warn("Ignoring invalid rating-changed event: {}", event);
            return;
        }

        Driver driver = driverRepository.findByUserId(event.driverId())
                .or(() -> driverRepository.findById(event.driverId()))
                .orElse(null);
        if (driver == null) {
            log.warn("Driver not found for rating-changed event driverId={}", event.driverId());
            return;
        }

        driver.setRatingAverage((float) event.average());
        driver.setRatingCount(event.count());
        driverRepository.save(driver);
    }

}

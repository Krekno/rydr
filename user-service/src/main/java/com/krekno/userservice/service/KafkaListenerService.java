package com.krekno.userservice.service;

import com.krekno.userservice.dto.event.DriverStatusEvent;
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

}

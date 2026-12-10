package com.krekno.locationservice.controller;

import com.krekno.locationservice.dto.DriverLocationPingRequest;
import com.krekno.locationservice.service.LocationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Controller;
import org.springframework.security.core.Authentication;

@Slf4j
@Controller
@RequiredArgsConstructor
public class LocationWebSocketController {

    private final LocationService locationService;

    @MessageMapping("/location.ping")
    public void pingLocation(@Payload @Valid DriverLocationPingRequest request, Authentication authentication) {
        if (authentication == null || !authentication.getName().equals(request.driverId().toString()))
            throw new org.springframework.messaging.MessagingException("Driver identity does not match token");
        log.debug("Received WebSocket location ping from driver: {}", request.driverId());
        locationService.updateDriverLocation(request);
    }
}

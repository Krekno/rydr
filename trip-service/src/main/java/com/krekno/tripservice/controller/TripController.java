package com.krekno.tripservice.controller;

import com.krekno.tripservice.dto.CreateTripRequest;
import com.krekno.tripservice.dto.TripResponse;
import com.krekno.tripservice.service.TripService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RequiredArgsConstructor
@RestController
@RequestMapping("/api/trip")
public class TripController {

    private final TripService tripService;

    @PostMapping
    public ResponseEntity<TripResponse> createTrip(
            @RequestBody @Valid CreateTripRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(TripResponse.from(tripService.createTrip(request, jwt)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<TripResponse> getTrip(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(TripResponse.from(tripService.getTrip(id, jwt)));
    }

    @PostMapping("/arrived/{id}")
    public ResponseEntity<TripResponse> arriveAtPickup(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(TripResponse.from(tripService.arriveAtPickup(id, jwt)));
    }

    @PostMapping("/start/{id}")
    public ResponseEntity<TripResponse> startTrip(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(TripResponse.from(tripService.startTrip(id, jwt)));
    }

    @PostMapping("/cancel/{id}")
    public ResponseEntity<TripResponse> cancelTrip(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(TripResponse.from(tripService.cancelTrip(id, jwt)));
    }

    @PostMapping("/complete/{id}")
    public ResponseEntity<TripResponse> completeTrip(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(TripResponse.from(tripService.completeTrip(id, jwt)));
    }

}

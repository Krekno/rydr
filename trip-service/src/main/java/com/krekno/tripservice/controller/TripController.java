package com.krekno.tripservice.controller;

import com.krekno.tripservice.dto.CreateTripRequest;
import com.krekno.tripservice.dto.PageResponse;
import com.krekno.tripservice.dto.TripEstimateResponse;
import com.krekno.tripservice.dto.TripResponse;
import com.krekno.tripservice.service.TripService;
import com.krekno.tripservice.service.DriverOfferService;
import com.krekno.tripservice.dto.DriverOfferResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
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
    private final DriverOfferService driverOfferService;

    @GetMapping("/offers/current")
    public ResponseEntity<DriverOfferResponse> currentOffer(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(driverOfferService.currentOffer(jwt));
    }

    @PostMapping("/offers/{offerId}/accept")
    public ResponseEntity<TripResponse> acceptOffer(@PathVariable UUID offerId, @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(driverOfferService.accept(offerId, jwt));
    }

    @PostMapping("/offers/{offerId}/reject")
    public ResponseEntity<Void> rejectOffer(@PathVariable UUID offerId, @AuthenticationPrincipal Jwt jwt) {
        driverOfferService.reject(offerId, jwt);
        return ResponseEntity.noContent().build();
    }

    @PostMapping
    public ResponseEntity<TripResponse> createTrip(
            @RequestBody @Valid CreateTripRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(TripResponse.from(tripService.createTrip(request, jwt)));
    }

    @PostMapping("/estimate")
    public ResponseEntity<TripEstimateResponse> estimate(
            @RequestBody @Valid CreateTripRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(tripService.estimate(request, jwt));
    }

    @PostMapping("/route")
    public ResponseEntity<com.krekno.tripservice.dto.TripRouteResponse> route(
            @RequestBody @Valid CreateTripRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(tripService.calculateRoute(request, jwt));
    }

    @GetMapping("/active")
    public ResponseEntity<TripResponse> activeTrip(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok(tripService.getActiveTrip(jwt));
    }

    @GetMapping("/{id}/rider")
    public ResponseEntity<com.krekno.tripservice.dto.RiderSummary> riderSummary(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(tripService.getRiderSummary(id, jwt));
    }

    @GetMapping("/history")
    public ResponseEntity<PageResponse<TripResponse>> customerHistory(
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(tripService.getCustomerHistory(jwt, pageable));
    }

    @GetMapping("/history/driver")
    public ResponseEntity<PageResponse<TripResponse>> driverHistory(
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(tripService.getDriverHistory(jwt, pageable));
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

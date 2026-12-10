package com.krekno.tripservice.controller;

import com.krekno.tripservice.dto.PageResponse;
import com.krekno.tripservice.dto.TripResponse;
import com.krekno.tripservice.dto.TripStatsResponse;
import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.service.AdminTripService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/admin/trips")
@RequiredArgsConstructor
public class AdminTripController {

    private final AdminTripService adminTripService;

    @GetMapping
    public ResponseEntity<PageResponse<TripResponse>> list(
            @RequestParam(required = false) TripStatus status,
            @RequestParam(required = false) UUID customerId,
            @RequestParam(required = false) UUID driverId,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(adminTripService.list(status, customerId, driverId, pageable));
    }

    @GetMapping("/stats")
    public ResponseEntity<TripStatsResponse> stats() {
        return ResponseEntity.ok(adminTripService.stats());
    }

    @GetMapping("/{id}")
    public ResponseEntity<TripResponse> get(@PathVariable UUID id) {
        return ResponseEntity.ok(adminTripService.get(id));
    }
}

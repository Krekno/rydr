package com.krekno.paymentservice.controller;

import com.krekno.paymentservice.entity.dto.PageResponse;
import com.krekno.paymentservice.entity.dto.PaymentResponse;
import com.krekno.paymentservice.service.RiderPaymentService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final RiderPaymentService riderPaymentService;

    @GetMapping("/me")
    public ResponseEntity<PageResponse<PaymentResponse>> myPayments(
            @AuthenticationPrincipal Jwt jwt,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(riderPaymentService.listForRider(jwt, pageable));
    }

    @GetMapping("/trip/{tripId}")
    public ResponseEntity<PaymentResponse> paymentForTrip(
            @PathVariable UUID tripId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(riderPaymentService.getForTrip(tripId, jwt));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PaymentResponse> payment(
            @PathVariable UUID id,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(riderPaymentService.getForRider(id, jwt));
    }
}

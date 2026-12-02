package com.krekno.paymentservice.controller;

import com.krekno.paymentservice.entity.dto.BuyerRequest;
import com.krekno.paymentservice.entity.dto.BuyerResponse;
import com.krekno.paymentservice.service.BuyerService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/buyer")
@RequiredArgsConstructor
public class BuyerController {
    private final BuyerService buyerService;

    @PostMapping
    public ResponseEntity<BuyerResponse> saveBuyer(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody @Valid BuyerRequest request
            ) {
        return ResponseEntity.ok(BuyerResponse.from(buyerService.saveBuyer(request, jwt)));
    }

    @GetMapping
    public ResponseEntity<BuyerResponse> getBuyer(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(BuyerResponse.from(buyerService.getBuyer(jwt)));
    }

    @DeleteMapping
    public ResponseEntity<Void> deleteBuyer(
            @AuthenticationPrincipal Jwt jwt
    ) {
        buyerService.deleteBuyer(jwt);
        return ResponseEntity.noContent().build();
    }
}

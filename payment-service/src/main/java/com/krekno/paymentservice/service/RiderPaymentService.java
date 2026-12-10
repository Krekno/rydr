package com.krekno.paymentservice.service;

import com.krekno.paymentservice.entity.Payment;
import com.krekno.paymentservice.entity.dto.PageResponse;
import com.krekno.paymentservice.entity.dto.PaymentResponse;
import com.krekno.paymentservice.repository.PaymentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RiderPaymentService {

    private final PaymentRepository paymentRepository;

    @Transactional(readOnly = true)
    public PageResponse<PaymentResponse> listForRider(Jwt jwt, Pageable pageable) {
        UUID passengerId = userId(jwt);
        return PageResponse.from(paymentRepository
                .findByPassengerIdOrderByCreatedAtDesc(passengerId, pageable)
                .map(PaymentResponse::from));
    }

    @Transactional(readOnly = true)
    public PaymentResponse getForRider(UUID paymentId, Jwt jwt) {
        Payment payment = paymentRepository.findByIdAndPassengerId(paymentId, userId(jwt))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
        return PaymentResponse.from(payment);
    }

    @Transactional(readOnly = true)
    public PaymentResponse getForTrip(UUID tripId, Jwt jwt) {
        Payment payment = paymentRepository.findByTripIdAndPassengerId(tripId, userId(jwt))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
        return PaymentResponse.from(payment);
    }

    private static UUID userId(Jwt jwt) {
        return UUID.fromString(Objects.requireNonNull(jwt.getSubject()));
    }
}

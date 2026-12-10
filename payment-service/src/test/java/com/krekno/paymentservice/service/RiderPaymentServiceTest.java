package com.krekno.paymentservice.service;

import com.krekno.paymentservice.entity.Payment;
import com.krekno.paymentservice.repository.PaymentRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RiderPaymentServiceTest {

    @Mock PaymentRepository paymentRepository;
    @InjectMocks RiderPaymentService service;

    private final UUID passengerId = UUID.randomUUID();

    private Jwt jwt(UUID subject) {
        return Jwt.withTokenValue("token").header("alg", "none")
                .subject(subject.toString()).claim("scope", "ROLE_USER").build();
    }

    private Payment payment(UUID passenger) {
        return Payment.builder().id(UUID.randomUUID()).tripId(UUID.randomUUID()).passengerId(passenger)
                .status("SUCCESS").amount(new BigDecimal("42.50")).currency("TRY").build();
    }

    @Test
    void listForRiderReturnsOwnPayments() {
        var pageable = PageRequest.of(0, 20);
        Payment payment = payment(passengerId);
        when(paymentRepository.findByPassengerIdOrderByCreatedAtDesc(passengerId, pageable))
                .thenReturn(new PageImpl<>(List.of(payment), pageable, 1));

        var response = service.listForRider(jwt(passengerId), pageable);

        assertEquals(1, response.content().size());
        assertEquals(payment.getId(), response.content().getFirst().id());
        assertEquals(1, response.totalElements());
    }

    @Test
    void getForRiderReturnsOnlyOwnPayment() {
        Payment payment = payment(passengerId);
        when(paymentRepository.findByIdAndPassengerId(payment.getId(), passengerId))
                .thenReturn(Optional.of(payment));

        assertEquals(payment.getId(), service.getForRider(payment.getId(), jwt(passengerId)).id());
    }

    @Test
    void getForRiderRejectsAnotherPassenger() {
        UUID other = UUID.randomUUID();
        UUID paymentId = UUID.randomUUID();
        when(paymentRepository.findByIdAndPassengerId(paymentId, other)).thenReturn(Optional.empty());

        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.getForRider(paymentId, jwt(other))).getStatusCode());
    }

    @Test
    void getForTripReturnsPaymentForOwner() {
        Payment payment = payment(passengerId);
        when(paymentRepository.findByTripIdAndPassengerId(payment.getTripId(), passengerId))
                .thenReturn(Optional.of(payment));

        assertEquals(payment.getId(), service.getForTrip(payment.getTripId(), jwt(passengerId)).id());
    }

    @Test
    void getForTripReturnsNotFoundForAnotherPassenger() {
        UUID other = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        when(paymentRepository.findByTripIdAndPassengerId(tripId, other)).thenReturn(Optional.empty());

        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.getForTrip(tripId, jwt(other))).getStatusCode());
    }
}

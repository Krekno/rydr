package com.krekno.paymentservice.entity.dto;

import com.krekno.paymentservice.entity.Payment;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record PaymentResponse(
        UUID id,
        UUID tripId,
        UUID passengerId,
        BigDecimal amount,
        String currency,
        String iyzicoPaymentId,
        String conversationId,
        String status,
        String errorCode,
        String errorMessage,
        Instant createdAt,
        Instant updatedAt
) {
    public static PaymentResponse from(Payment payment) {
        return new PaymentResponse(
                payment.getId(),
                payment.getTripId(),
                payment.getPassengerId(),
                payment.getAmount(),
                payment.getCurrency(),
                payment.getIyzicoPaymentId(),
                payment.getConversationId(),
                payment.getStatus(),
                payment.getErrorCode(),
                payment.getErrorMessage(),
                payment.getCreatedAt(),
                payment.getUpdatedAt()
        );
    }
}

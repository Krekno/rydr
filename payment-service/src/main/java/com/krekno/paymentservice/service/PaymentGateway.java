package com.krekno.paymentservice.service;

import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.entity.Card;
import com.krekno.paymentservice.entity.dto.event.TripCompletedEvent;

import java.math.BigDecimal;

public interface PaymentGateway {

    PaymentResult charge(TripCompletedEvent event, Buyer buyer, Card card);

    record PaymentResult(
            boolean success,
            String paymentId,
            String conversationId,
            BigDecimal paidPrice,
            String currency,
            String errorCode,
            String errorMessage
    ) {
    }
}

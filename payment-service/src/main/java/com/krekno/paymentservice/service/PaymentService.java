package com.krekno.paymentservice.service;

import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.entity.Card;
import com.krekno.paymentservice.entity.Payment;
import com.krekno.paymentservice.entity.dto.event.TripCompletedEvent;
import com.krekno.paymentservice.repository.BuyerRepository;
import com.krekno.paymentservice.repository.CardRepository;
import com.krekno.paymentservice.repository.PaymentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {

    private static final String PENDING = "PENDING";
    private static final String SUCCESS = "SUCCESS";
    private static final String FAILED = "FAILED";
    private static final Duration PENDING_CLAIM_TIMEOUT = Duration.ofMinutes(2);

    private final BuyerRepository buyerRepository;
    private final CardRepository cardRepository;
    private final PaymentRepository paymentRepository;
    private final PaymentGateway paymentGateway;

    @KafkaListener(topics = "trip-completed", groupId = "payment-trip-completed")
    public Payment createPayment(TripCompletedEvent event) {
        if (event == null || event.tripId() == null || event.userId() == null) {
            log.warn("Ignoring invalid trip-completed event: {}", event);
            return null;
        }

        Optional<Payment> existing = paymentRepository.findByTripId(event.tripId());
        if (existing.isPresent()) {
            Payment payment = existing.get();
            if (isSuccess(payment)) {
                log.info("Trip {} is already paid for; ignoring duplicate event", event.tripId());
                return payment;
            }
            if (isPending(payment) && !isStale(payment)) {
                log.info("Trip {} payment is already in progress; ignoring duplicate event", event.tripId());
                return payment;
            }
        }

        Buyer buyer = buyerRepository.findByUserId(event.userId())
                .orElseThrow(() -> new IllegalStateException("Buyer not found for user " + event.userId()));
        Card card = cardRepository.findByUserIdAndIsDefaultTrue(event.userId())
                .orElseThrow(() -> new IllegalStateException("Default card not found for user " + event.userId()));

        Payment payment = existing.orElseGet(() -> Payment.builder()
                .tripId(event.tripId())
                .passengerId(event.userId())
                .currency("TRY")
                .build());
        payment.setStatus(PENDING);
        payment.setUpdatedAt(Instant.now());
        payment.setErrorCode(null);
        payment.setErrorMessage(null);

        try {
            payment = paymentRepository.saveAndFlush(payment);
        } catch (DataIntegrityViolationException ex) {
            // Another instance claimed the same trip first; never charge a second time.
            log.warn("Payment claim conflict for trip {}; returning the existing claim", event.tripId());
            return paymentRepository.findByTripId(event.tripId()).orElse(null);
        }

        PaymentGateway.PaymentResult result = paymentGateway.charge(event, buyer, card);
        payment.setConversationId(result.conversationId() != null
                ? result.conversationId()
                : event.tripId().toString());
        payment.setIyzicoPaymentId(result.paymentId());

        if (result.success()) {
            payment.setStatus(SUCCESS);
            payment.setAmount(result.paidPrice() != null ? result.paidPrice() : event.price());
            payment.setCurrency(result.currency() != null ? result.currency() : payment.getCurrency());
            payment.setErrorCode(null);
            payment.setErrorMessage(null);
        } else {
            payment.setStatus(FAILED);
            payment.setAmount(payment.getAmount() != null ? payment.getAmount() : event.price());
            payment.setErrorCode(result.errorCode());
            payment.setErrorMessage(result.errorMessage());
            log.warn("Payment failed for trip {}: {} {}", event.tripId(), result.errorCode(), result.errorMessage());
        }

        return paymentRepository.save(payment);
    }

    private static boolean isSuccess(Payment payment) {
        return payment.getStatus() != null && SUCCESS.equalsIgnoreCase(payment.getStatus());
    }

    private static boolean isPending(Payment payment) {
        return payment.getStatus() != null && PENDING.equalsIgnoreCase(payment.getStatus());
    }

    private static boolean isStale(Payment payment) {
        return payment.getUpdatedAt() == null
                || payment.getUpdatedAt().isBefore(Instant.now().minus(PENDING_CLAIM_TIMEOUT));
    }
}

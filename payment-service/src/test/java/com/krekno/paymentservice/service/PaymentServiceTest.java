package com.krekno.paymentservice.service;

import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.entity.Card;
import com.krekno.paymentservice.entity.Payment;
import com.krekno.paymentservice.entity.dto.event.TripCompletedEvent;
import com.krekno.paymentservice.repository.BuyerRepository;
import com.krekno.paymentservice.repository.CardRepository;
import com.krekno.paymentservice.repository.PaymentRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PaymentServiceTest {

    @Mock BuyerRepository buyerRepository;
    @Mock CardRepository cardRepository;
    @Mock PaymentRepository paymentRepository;
    @Mock PaymentGateway paymentGateway;
    @InjectMocks PaymentService service;

    private TripCompletedEvent event(UUID tripId, UUID userId) {
        return new TripCompletedEvent(UUID.randomUUID(), tripId, userId, new BigDecimal("42.50"));
    }

    private Buyer buyer(UUID userId) {
        return Buyer.builder().id(UUID.randomUUID()).userId(userId).name("Ada").surname("Lovelace")
                .identityNumber("encrypted").email("ada@example.com").build();
    }

    private Card card(UUID userId) {
        return Card.builder().id(UUID.randomUUID()).userId(userId).cardUserKey("encrypted-key")
                .cardToken("encrypted-token").lastFour("4242").alias("Personal").isDefault(true).build();
    }

    private Payment payment(UUID tripId, UUID userId, String status, Instant updatedAt) {
        return Payment.builder().id(UUID.randomUUID()).tripId(tripId).passengerId(userId)
                .status(status).currency("TRY").amount(new BigDecimal("42.50")).updatedAt(updatedAt).build();
    }

    private PaymentGateway.PaymentResult success() {
        return new PaymentGateway.PaymentResult(true, "iyzico-1", "trip-conversation",
                new BigDecimal("42.50"), "TRY", null, null);
    }

    private PaymentGateway.PaymentResult failure() {
        return new PaymentGateway.PaymentResult(false, "iyzico-2", "trip-conversation",
                null, "TRY", "CARD_DECLINED", "Card was declined");
    }

    @Test
    void alreadySuccessfulPaymentIsReturnedWithoutCharging() {
        UUID tripId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Payment existing = payment(tripId, userId, "SUCCESS", Instant.now());
        when(paymentRepository.findByTripId(tripId)).thenReturn(Optional.of(existing));

        assertSame(existing, service.createPayment(event(tripId, userId)));

        verifyNoInteractions(paymentGateway, buyerRepository, cardRepository);
    }

    @Test
    void recentPendingPaymentIsNotChargedAgain() {
        UUID tripId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Payment existing = payment(tripId, userId, "PENDING", Instant.now());
        when(paymentRepository.findByTripId(tripId)).thenReturn(Optional.of(existing));

        assertSame(existing, service.createPayment(event(tripId, userId)));

        verifyNoInteractions(paymentGateway, buyerRepository, cardRepository);
    }

    @Test
    void newTripIsChargedAndStoredAsSuccess() {
        UUID tripId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(paymentRepository.findByTripId(tripId)).thenReturn(Optional.empty());
        when(buyerRepository.findByUserId(userId)).thenReturn(Optional.of(buyer(userId)));
        when(cardRepository.findByUserIdAndIsDefaultTrue(userId)).thenReturn(Optional.of(card(userId)));
        when(paymentGateway.charge(any(), any(), any())).thenReturn(success());
        when(paymentRepository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(paymentRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        Payment result = service.createPayment(event(tripId, userId));

        assertEquals("SUCCESS", result.getStatus());
        assertEquals("iyzico-1", result.getIyzicoPaymentId());
        assertEquals("trip-conversation", result.getConversationId());
        assertEquals(new BigDecimal("42.50"), result.getAmount());
        assertNull(result.getErrorCode());
    }

    @Test
    void failedChargeIsStoredAsFailedSoItCanBeRetried() {
        UUID tripId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(paymentRepository.findByTripId(tripId)).thenReturn(Optional.empty());
        when(buyerRepository.findByUserId(userId)).thenReturn(Optional.of(buyer(userId)));
        when(cardRepository.findByUserIdAndIsDefaultTrue(userId)).thenReturn(Optional.of(card(userId)));
        when(paymentGateway.charge(any(), any(), any())).thenReturn(failure());
        when(paymentRepository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(paymentRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        Payment result = service.createPayment(event(tripId, userId));

        assertEquals("FAILED", result.getStatus());
        assertEquals("CARD_DECLINED", result.getErrorCode());
        assertEquals("Card was declined", result.getErrorMessage());
    }

    @Test
    void failedPaymentIsRetried() {
        UUID tripId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Payment existing = payment(tripId, userId, "FAILED", Instant.now().minusSeconds(3600));
        when(paymentRepository.findByTripId(tripId)).thenReturn(Optional.of(existing));
        when(buyerRepository.findByUserId(userId)).thenReturn(Optional.of(buyer(userId)));
        when(cardRepository.findByUserIdAndIsDefaultTrue(userId)).thenReturn(Optional.of(card(userId)));
        when(paymentGateway.charge(any(), any(), any())).thenReturn(success());
        when(paymentRepository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(paymentRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        Payment result = service.createPayment(event(tripId, userId));

        assertEquals("SUCCESS", result.getStatus());
        assertEquals("iyzico-1", result.getIyzicoPaymentId());
    }

    @Test
    void stalePendingPaymentIsRetried() {
        UUID tripId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Payment existing = payment(tripId, userId, "PENDING", Instant.now().minusSeconds(600));
        when(paymentRepository.findByTripId(tripId)).thenReturn(Optional.of(existing));
        when(buyerRepository.findByUserId(userId)).thenReturn(Optional.of(buyer(userId)));
        when(cardRepository.findByUserIdAndIsDefaultTrue(userId)).thenReturn(Optional.of(card(userId)));
        when(paymentGateway.charge(any(), any(), any())).thenReturn(success());
        when(paymentRepository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(paymentRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        Payment result = service.createPayment(event(tripId, userId));

        assertEquals("SUCCESS", result.getStatus());
    }

    @Test
    void claimConflictNeverChargesASecondTime() {
        UUID tripId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Payment claimedByOther = payment(tripId, userId, "PENDING", Instant.now());
        when(paymentRepository.findByTripId(tripId))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(claimedByOther));
        when(buyerRepository.findByUserId(userId)).thenReturn(Optional.of(buyer(userId)));
        when(cardRepository.findByUserIdAndIsDefaultTrue(userId)).thenReturn(Optional.of(card(userId)));
        when(paymentRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("duplicate"));

        assertSame(claimedByOther, service.createPayment(event(tripId, userId)));

        verifyNoInteractions(paymentGateway);
    }

    @Test
    void missingBuyerFailsWithoutClaimingOrCharging() {
        UUID tripId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(paymentRepository.findByTripId(tripId)).thenReturn(Optional.empty());
        when(buyerRepository.findByUserId(userId)).thenReturn(Optional.empty());

        assertThrows(IllegalStateException.class, () -> service.createPayment(event(tripId, userId)));

        verify(paymentRepository, never()).saveAndFlush(any());
        verifyNoInteractions(paymentGateway);
    }

    @Test
    void missingDefaultCardFailsWithoutClaimingOrCharging() {
        UUID tripId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        when(paymentRepository.findByTripId(tripId)).thenReturn(Optional.empty());
        when(buyerRepository.findByUserId(userId)).thenReturn(Optional.of(buyer(userId)));
        when(cardRepository.findByUserIdAndIsDefaultTrue(userId)).thenReturn(Optional.empty());

        assertThrows(IllegalStateException.class, () -> service.createPayment(event(tripId, userId)));

        verify(paymentRepository, never()).saveAndFlush(any());
        verifyNoInteractions(paymentGateway);
    }

    @Test
    void invalidEventIsIgnored() {
        assertNull(service.createPayment(null));
        assertNull(service.createPayment(new TripCompletedEvent(UUID.randomUUID(), null, UUID.randomUUID(), BigDecimal.TEN)));
        assertNull(service.createPayment(new TripCompletedEvent(UUID.randomUUID(), UUID.randomUUID(), null, BigDecimal.TEN)));

        verifyNoInteractions(paymentRepository, buyerRepository, cardRepository, paymentGateway);
    }
}

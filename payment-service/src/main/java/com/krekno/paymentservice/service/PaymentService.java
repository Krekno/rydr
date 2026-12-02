package com.krekno.paymentservice.service;

import com.iyzipay.Options;
import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.entity.Card;
import com.krekno.paymentservice.entity.Payment;
import com.krekno.paymentservice.entity.dto.event.TripCompletedEvent;
import com.krekno.paymentservice.repository.BuyerRepository;
import com.krekno.paymentservice.repository.CardRepository;
import com.krekno.paymentservice.repository.PaymentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {
    private final BuyerRepository buyerRepository;
    private final CardRepository cardRepository;
    private final PaymentRepository paymentRepository;
    private final Options iyzicoOptions;
    private final EncryptionService encryptionService;

    @KafkaListener(
            topics = "trip-completed",
            groupId = "payment-trip-completed"
    )
    public Payment createPayment(TripCompletedEvent event) {

        if (paymentRepository.existsByTripId(event.tripId())) {
            log.warn("Trip {} is already paid for; ignoring duplicate event", event.tripId());
            return null;
        }

        Buyer buyer = buyerRepository.findByUserId(event.userId())
                .orElseThrow(() -> new IllegalStateException("Buyer not found"));

        Card card = cardRepository.findByUserIdAndIsDefaultTrue(event.userId())
                .orElseThrow(() -> new IllegalStateException("Card not found"));

        com.iyzipay.model.PaymentCard paymentCard = new com.iyzipay.model.PaymentCard();
        paymentCard.setCardUserKey(encryptionService.decrypt(card.getCardUserKey()));
        paymentCard.setCardToken(encryptionService.decrypt(card.getCardToken()));

        com.iyzipay.model.Address billingAddress = new com.iyzipay.model.Address();
        billingAddress.setAddress(buyer.getRegistrationAddress());
        billingAddress.setContactName(buyer.getName() + " " + buyer.getSurname());
        billingAddress.setCity(buyer.getCity());
        billingAddress.setCountry(buyer.getCountry());

        com.iyzipay.model.Buyer iyzicoBuyer = new com.iyzipay.model.Buyer();
        iyzicoBuyer.setId(buyer.getUserId().toString());
        iyzicoBuyer.setName(buyer.getName());
        iyzicoBuyer.setSurname(buyer.getSurname());
        iyzicoBuyer.setIdentityNumber(encryptionService.decrypt(buyer.getIdentityNumber()));
        iyzicoBuyer.setEmail(buyer.getEmail());
        iyzicoBuyer.setGsmNumber(buyer.getGsmNumber());
        iyzicoBuyer.setRegistrationAddress(buyer.getRegistrationAddress());
        iyzicoBuyer.setCity(buyer.getCity());
        iyzicoBuyer.setCountry(buyer.getCountry());

        com.iyzipay.model.BasketItem basketItem = new com.iyzipay.model.BasketItem();
        basketItem.setId(event.tripId().toString());
        basketItem.setPrice(event.price());
        basketItem.setName("ride");
        basketItem.setCategory1("ride");
        basketItem.setItemType("VIRTUAL");

        List<com.iyzipay.model.BasketItem> items = List.of(basketItem);

        com.iyzipay.request.CreatePaymentRequest createPaymentRequest = new com.iyzipay.request.CreatePaymentRequest();

        createPaymentRequest.setPrice(event.price());
        createPaymentRequest.setPaidPrice(event.price());
        createPaymentRequest.setPaymentCard(paymentCard);
        createPaymentRequest.setBuyer(iyzicoBuyer);
        createPaymentRequest.setBillingAddress(billingAddress);
        createPaymentRequest.setBasketItems(items);

        com.iyzipay.model.Payment iyzicoPayment = com.iyzipay.model.Payment.create(createPaymentRequest, iyzicoOptions);

        if (iyzicoPayment == null) {
            throw new IllegalStateException("Empty response from iyzico");
        }

        Payment payment = new Payment();
        payment.setTripId(event.tripId());
        payment.setPassengerId(event.userId());

        if ("success".equals(iyzicoPayment.getStatus())) {
            payment.setIyzicoPaymentId(iyzicoPayment.getPaymentId());
            payment.setConversationId(iyzicoPayment.getConversationId());
            payment.setAmount(iyzicoPayment.getPaidPrice());
            payment.setCurrency(iyzicoPayment.getCurrency());
            payment.setStatus(iyzicoPayment.getStatus());
            return paymentRepository.save(payment);
        } else {
            payment.setIyzicoPaymentId(iyzicoPayment.getPaymentId());
            payment.setConversationId(iyzicoPayment.getConversationId());
            payment.setStatus(iyzicoPayment.getStatus() != null ? iyzicoPayment.getStatus() : "failure");
            payment.setErrorCode(iyzicoPayment.getErrorCode());
            payment.setErrorMessage(iyzicoPayment.getErrorMessage());
            return paymentRepository.save(payment);
        }
    }
}

package com.krekno.paymentservice.service;

import com.iyzipay.Options;
import com.iyzipay.model.Address;
import com.iyzipay.model.BasketItem;
import com.iyzipay.model.PaymentCard;
import com.iyzipay.request.CreatePaymentRequest;
import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.entity.Card;
import com.krekno.paymentservice.entity.dto.event.TripCompletedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class IyzicoPaymentGateway implements PaymentGateway {

    private final Options iyzicoOptions;
    private final EncryptionService encryptionService;

    @Override
    public PaymentResult charge(TripCompletedEvent event, Buyer buyer, Card card) {
        PaymentCard paymentCard = new PaymentCard();
        paymentCard.setCardUserKey(encryptionService.decrypt(card.getCardUserKey()));
        paymentCard.setCardToken(encryptionService.decrypt(card.getCardToken()));

        Address billingAddress = new Address();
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

        BasketItem basketItem = new BasketItem();
        basketItem.setId(event.tripId().toString());
        basketItem.setPrice(event.price());
        basketItem.setName("ride");
        basketItem.setCategory1("ride");
        basketItem.setItemType("VIRTUAL");

        CreatePaymentRequest request = new CreatePaymentRequest();
        request.setLocale("tr");
        request.setConversationId(event.tripId().toString());
        request.setPrice(event.price());
        request.setPaidPrice(event.price());
        request.setCurrency("TRY");
        request.setInstallment(1);
        request.setBasketId(event.tripId().toString());
        request.setPaymentChannel("WEB");
        request.setPaymentGroup("PRODUCT");
        request.setPaymentCard(paymentCard);
        request.setBuyer(iyzicoBuyer);
        request.setBillingAddress(billingAddress);
        request.setBasketItems(List.of(basketItem));

        com.iyzipay.model.Payment payment = com.iyzipay.model.Payment.create(request, iyzicoOptions);
        if (payment == null) {
            return new PaymentResult(false, null, event.tripId().toString(), null, "TRY",
                    "EMPTY_RESPONSE", "Empty response from iyzico");
        }

        boolean success = "success".equalsIgnoreCase(payment.getStatus());
        return new PaymentResult(
                success,
                payment.getPaymentId(),
                event.tripId().toString(),
                payment.getPaidPrice(),
                payment.getCurrency() != null ? payment.getCurrency() : "TRY",
                payment.getErrorCode(),
                payment.getErrorMessage()
        );
    }
}

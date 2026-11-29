package com.krekno.paymentservice.service;

import com.iyzipay.Options;
import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.entity.Card;
import com.krekno.paymentservice.entity.dto.CreateCardRequest;
import com.krekno.paymentservice.repository.BuyerRepository;
import com.krekno.paymentservice.repository.CardRepository;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.NonNull;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CardService {
    private final CardRepository cardRepository;
    private final BuyerRepository buyerRepository;
    private final EncryptionService encryptionService;
    private final Options iyzicoOptions;

    public Card createCardDispatch(CreateCardRequest request, Jwt jwt) {
        UUID userId = getUserId(jwt);
        Buyer buyer = buyerRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalStateException("userId not found"));

        return !buyer.getCardUserKey().isEmpty()
                ? createCard(request, jwt)
                : createUserAndCard(request, jwt);
    }

    @NonNull
    private Card createUserAndCard(CreateCardRequest request, Jwt jwt) {
        UUID userId = getUserId(jwt);
        Buyer buyer = buyerRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalStateException("userId not found"));

        com.iyzipay.model.CardInformation cardInformation = createCardInformation(request);

        com.iyzipay.request.CreateCardRequest createCardRequest = new com.iyzipay.request.CreateCardRequest();

        createCardRequest.setCard(cardInformation);
        createCardRequest.setEmail(buyer.getEmail());

        return createCard(request, userId, buyer, createCardRequest);
    }

    @NonNull
    private Card createCard(CreateCardRequest request, Jwt jwt) {
        UUID userId = getUserId(jwt);
        Buyer buyer = buyerRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalStateException("userId not found"));

        com.iyzipay.model.CardInformation cardInformation = createCardInformation(request);

        com.iyzipay.request.CreateCardRequest createCardRequest = new com.iyzipay.request.CreateCardRequest();

        createCardRequest.setCard(cardInformation);
        createCardRequest.setCardUserKey(encryptionService.decrypt(buyer.getCardUserKey()));

        return createCard(request, userId, buyer, createCardRequest);
    }

    public List<Card> getCards(Jwt jwt) {
        UUID userId = getUserId(jwt);
        return cardRepository.findAllByUserId(userId)
                .orElseThrow(() -> new IllegalStateException("no cards found"));
    }

    public void deleteCard(UUID cardId, Jwt jwt) {
        UUID userId = getUserId(jwt);

        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new IllegalStateException("no card found"));

        if (!card.getUserId().equals(userId)) {
            throw new SecurityException("userId doesn't match");
        }

        com.iyzipay.request.DeleteCardRequest request = new com.iyzipay.request.DeleteCardRequest();
        request.setCardToken(card.getCardToken());
        request.setCardUserKey(card.getCardUserKey());

        com.iyzipay.model.Card.delete(request, iyzicoOptions);
    }


    @NonNull
    private Card createCard(CreateCardRequest request, UUID userId, Buyer buyer, com.iyzipay.request.CreateCardRequest createCardRequest) {
        com.iyzipay.model.Card cardResponse = com.iyzipay.model.Card.create(createCardRequest, iyzicoOptions);

        Card card = new Card();
        card.setAlias(request.cardAlias());
        card.setBuyer(buyerRepository.findByUserId(userId).orElseThrow(() -> new IllegalStateException("Buyer not found")));
        card.setCardToken(encryptionService.encrypt(cardResponse.getCardToken()));
        card.setCardUserKey(encryptionService.encrypt(cardResponse.getCardUserKey()));
        buyer.setCardUserKey(encryptionService.encrypt(cardResponse.getCardUserKey()));

        card.setLastFour(cardResponse.getLastFourDigits());
        card.setIsDefault(Boolean.TRUE);

        return cardRepository.save(card);
    }

    private com.iyzipay.model.CardInformation createCardInformation(CreateCardRequest request) {
        com.iyzipay.model.CardInformation cardInformation = new com.iyzipay.model.CardInformation();

        cardInformation.setCardAlias(request.cardAlias());
        cardInformation.setCardHolderName(request.cardHolderName());
        cardInformation.setCardNumber(request.cardNumber());
        cardInformation.setExpireMonth(request.expireMonth());
        cardInformation.setExpireYear(request.expireYear());
        return cardInformation;
    }

    @NonNull
    private UUID getUserId(Jwt jwt) {
        return UUID.fromString(
                Objects.requireNonNull(jwt.getSubject())
        );
    }
}

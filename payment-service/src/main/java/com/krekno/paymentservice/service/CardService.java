package com.krekno.paymentservice.service;

import com.iyzipay.Options;
import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.entity.Card;
import com.krekno.paymentservice.entity.dto.CreateCardRequest;
import com.krekno.paymentservice.repository.BuyerRepository;
import com.krekno.paymentservice.repository.CardRepository;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.NonNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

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

    @Transactional
    public Card createCardDispatch(CreateCardRequest request, Jwt jwt) {
        UUID userId = getUserId(jwt);
        Buyer buyer = buyerRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "userId not found"));

        return buyer.getCardUserKey() != null && !buyer.getCardUserKey().isBlank()
                ? createCard(request, jwt)
                : createUserAndCard(request, jwt);
    }

    @NonNull
    private Card createUserAndCard(CreateCardRequest request, Jwt jwt) {
        UUID userId = getUserId(jwt);
        Buyer buyer = buyerRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "userId not found"));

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
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "userId not found"));

        com.iyzipay.model.CardInformation cardInformation = createCardInformation(request);

        com.iyzipay.request.CreateCardRequest createCardRequest = new com.iyzipay.request.CreateCardRequest();

        createCardRequest.setCard(cardInformation);
        createCardRequest.setCardUserKey(encryptionService.decrypt(buyer.getCardUserKey()));

        return createCard(request, userId, buyer, createCardRequest);
    }

    public List<Card> getCards(Jwt jwt) {
        UUID userId = getUserId(jwt);
        return cardRepository.findAllByUserId(userId);
    }

    @Transactional
    public Card setDefaultCard(UUID cardId, Jwt jwt) {
        UUID userId = getUserId(jwt);

        Card selected = cardRepository.findById(cardId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "no card found"));

        if (!selected.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "userId doesn't match");
        }

        List<Card> cards = cardRepository.findAllByUserId(userId);
        for (Card card : cards) {
            card.setIsDefault(card.getId().equals(cardId));
        }
        cardRepository.saveAll(cards);

        return selected;
    }

    @Transactional
    public void deleteCard(UUID cardId, Jwt jwt) {
        UUID userId = getUserId(jwt);

        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "no card found"));

        if (!card.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "userId doesn't match");
        }

        com.iyzipay.request.DeleteCardRequest request = new com.iyzipay.request.DeleteCardRequest();
        request.setCardToken(encryptionService.decrypt(card.getCardToken()));
        request.setCardUserKey(encryptionService.decrypt(card.getCardUserKey()));

        com.iyzipay.model.Card deleteResponse = com.iyzipay.model.Card.delete(request, iyzicoOptions);
        if (deleteResponse == null || !"success".equals(deleteResponse.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    deleteResponse != null ? deleteResponse.getErrorMessage() : "Empty response from iyzico"
            );
        }

        boolean wasDefault = Boolean.TRUE.equals(card.getIsDefault());
        cardRepository.delete(card);

        if (wasDefault) {
            cardRepository.findAllByUserId(userId).stream()
                    .findFirst()
                    .ifPresent(remaining -> {
                        remaining.setIsDefault(Boolean.TRUE);
                        cardRepository.save(remaining);
                    });
        }
    }


    @NonNull
    private Card createCard(CreateCardRequest request, UUID userId, Buyer buyer, com.iyzipay.request.CreateCardRequest createCardRequest) {
        com.iyzipay.model.Card cardResponse = com.iyzipay.model.Card.create(createCardRequest, iyzicoOptions);
        if (cardResponse == null || !"success".equals(cardResponse.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    cardResponse != null ? cardResponse.getErrorMessage() : "Empty response from iyzico"
            );
        }

        cardRepository.findAllByUserId(userId).forEach(existing -> {
            if (Boolean.TRUE.equals(existing.getIsDefault())) {
                existing.setIsDefault(Boolean.FALSE);
                cardRepository.save(existing);
            }
        });

        String encryptedCardUserKey = encryptionService.encrypt(cardResponse.getCardUserKey());

        Card card = new Card();
        card.setUserId(userId);
        card.setAlias(request.cardAlias());
        card.setBuyer(buyer);
        card.setCardToken(encryptionService.encrypt(cardResponse.getCardToken()));
        card.setCardUserKey(encryptedCardUserKey);

        buyer.setCardUserKey(encryptedCardUserKey);
        buyerRepository.save(buyer);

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

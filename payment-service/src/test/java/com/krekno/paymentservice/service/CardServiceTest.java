package com.krekno.paymentservice.service;

import com.iyzipay.Options;
import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.entity.Card;
import com.krekno.paymentservice.repository.BuyerRepository;
import com.krekno.paymentservice.repository.CardRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CardServiceTest {

    @Mock CardRepository cardRepository;
    @Mock BuyerRepository buyerRepository;
    @Mock EncryptionService encryptionService;
    @Mock Options iyzicoOptions;
    @InjectMocks CardService service;

    private Jwt jwt(UUID userId) {
        return Jwt.withTokenValue("token").header("alg", "none").subject(userId.toString()).build();
    }

    private Card card(UUID userId, boolean isDefault) {
        return Card.builder().id(UUID.randomUUID()).userId(userId).cardUserKey("key")
                .cardToken("token").lastFour("4242").alias("Personal").isDefault(isDefault).build();
    }

    @Test
    void createCardRequiresAnExistingBuyer() {
        UUID userId = UUID.randomUUID();
        when(buyerRepository.findByUserId(userId)).thenReturn(Optional.empty());

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.createCardDispatch(new com.krekno.paymentservice.entity.dto.CreateCardRequest(
                        "Personal", "2030", "12", "4242424242424242", "Ada Lovelace"), jwt(userId)));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
    }

    @Test
    void getCardsReturnsOnlyCallersCards() {
        UUID userId = UUID.randomUUID();
        List<Card> cards = List.of(card(userId, true), card(userId, false));
        when(cardRepository.findAllByUserId(userId)).thenReturn(cards);

        assertEquals(cards, service.getCards(jwt(userId)));
    }

    @Test
    void setDefaultCardMarksSelectedAndClearsOthers() {
        UUID userId = UUID.randomUUID();
        Card first = card(userId, true);
        Card second = card(userId, false);
        List<Card> cards = List.of(first, second);
        when(cardRepository.findById(second.getId())).thenReturn(Optional.of(second));
        when(cardRepository.findAllByUserId(userId)).thenReturn(cards);

        Card selected = service.setDefaultCard(second.getId(), jwt(userId));

        assertEquals(second.getId(), selected.getId());
        assertEquals(false, first.getIsDefault());
        assertEquals(true, second.getIsDefault());
        verify(cardRepository).saveAll(cards);
    }

    @Test
    void setDefaultCardRejectsAnotherUsersCard() {
        UUID owner = UUID.randomUUID();
        Card card = card(owner, false);
        when(cardRepository.findById(card.getId())).thenReturn(Optional.of(card));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.setDefaultCard(card.getId(), jwt(UUID.randomUUID())));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verify(cardRepository, never()).saveAll(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void setDefaultCardRequiresExistingCard() {
        UUID cardId = UUID.randomUUID();
        when(cardRepository.findById(cardId)).thenReturn(Optional.empty());

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.setDefaultCard(cardId, jwt(UUID.randomUUID())));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
    }

    @Test
    void deleteCardRequiresExistingCard() {
        UUID userId = UUID.randomUUID();
        UUID cardId = UUID.randomUUID();
        when(cardRepository.findById(cardId)).thenReturn(Optional.empty());

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.deleteCard(cardId, jwt(userId)));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
        verify(cardRepository, never()).delete(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void deleteCardRejectsAnotherUsersCard() {
        UUID owner = UUID.randomUUID();
        Card card = card(owner, true);
        when(cardRepository.findById(card.getId())).thenReturn(Optional.of(card));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.deleteCard(card.getId(), jwt(UUID.randomUUID())));

        assertEquals(HttpStatus.FORBIDDEN, error.getStatusCode());
        verify(cardRepository, never()).delete(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void deleteCardRequiresOwnershipBeforeCallingIyzico() {
        UUID owner = UUID.randomUUID();
        Card card = card(owner, false);
        when(cardRepository.findById(card.getId())).thenReturn(Optional.of(card));

        assertThrows(ResponseStatusException.class,
                () -> service.deleteCard(card.getId(), jwt(UUID.randomUUID())));

        verify(encryptionService, never()).decrypt(org.mockito.ArgumentMatchers.anyString());
    }

}

package com.krekno.paymentservice.service;

import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.entity.dto.BuyerRequest;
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

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BuyerServiceTest {
    @Mock BuyerRepository buyerRepository;
    @Mock CardRepository cardRepository;
    @Mock EncryptionService encryptionService;
    @InjectMocks BuyerService service;

    private Jwt jwt(UUID userId) {
        return Jwt.withTokenValue("token").header("alg", "none").subject(userId.toString()).build();
    }

    @Test
    void savesBuyerWithEncryptedIdentity() {
        UUID userId = UUID.randomUUID();
        when(buyerRepository.findByUserId(userId)).thenReturn(Optional.empty());
        when(encryptionService.encrypt("identity")).thenReturn("encrypted");
        when(buyerRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        BuyerRequest request = new BuyerRequest("Ada", "Lovelace", "identity", "ada@example.com", "123", "Address", "London", "UK");

        Buyer saved = service.saveBuyer(request, jwt(userId));

        assertEquals(userId, saved.getUserId());
        assertEquals("encrypted", saved.getIdentityNumber());
        assertEquals("ada@example.com", saved.getEmail());
        verify(buyerRepository).save(saved);
    }

    @Test
    void getBuyerReturns404WhenNoBuyerExists() {
        UUID userId = UUID.randomUUID();
        when(buyerRepository.findByUserId(userId)).thenReturn(Optional.empty());

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.getBuyer(jwt(userId)));
        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
    }

    @Test
    void deletingBuyerAlsoDeletesItsCards() {
        UUID userId = UUID.randomUUID();

        service.deleteBuyer(jwt(userId));

        verify(cardRepository).deleteAllByUserId(userId);
        verify(buyerRepository).deleteByUserId(userId);
    }
}

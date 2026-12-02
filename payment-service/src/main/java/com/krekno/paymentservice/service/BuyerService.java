package com.krekno.paymentservice.service;

import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.entity.dto.BuyerRequest;
import com.krekno.paymentservice.repository.BuyerRepository;
import com.krekno.paymentservice.repository.CardRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class BuyerService {
    private final BuyerRepository buyerRepository;
    private final CardRepository cardRepository;
    private final EncryptionService encryptionService;

    public Buyer saveBuyer(BuyerRequest request, Jwt jwt) {
        UUID userId = getUserId(jwt);

        Buyer buyer = buyerRepository.findByUserId(userId)
                .orElseGet(Buyer::new);

        buyer.setUserId(userId);
        buyer.setName(request.name());
        buyer.setSurname(request.surname());
        buyer.setIdentityNumber(encryptionService.encrypt(request.identityNumber()));
        buyer.setEmail(request.email());
        buyer.setGsmNumber(request.gsmNumber());
        buyer.setRegistrationAddress(request.registrationAddress());
        buyer.setCity(request.city());
        buyer.setCountry(request.country());

        return buyerRepository.save(buyer);
    }

    public Buyer getBuyer(Jwt jwt) {
        UUID userId = getUserId(jwt);

        return buyerRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "buyer not found"));
    }

    @Transactional
    public void deleteBuyer(Jwt jwt) {
        UUID userId = getUserId(jwt);

        cardRepository.deleteAllByUserId(userId);
        buyerRepository.deleteByUserId(userId);
    }

    private UUID getUserId(Jwt jwt) {
        return UUID.fromString(
                Objects.requireNonNull(jwt.getSubject())
        );
    }
}

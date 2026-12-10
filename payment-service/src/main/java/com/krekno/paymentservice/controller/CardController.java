package com.krekno.paymentservice.controller;

import com.krekno.paymentservice.entity.Card;
import com.krekno.paymentservice.entity.dto.CardResponse;
import com.krekno.paymentservice.entity.dto.CreateCardRequest;
import com.krekno.paymentservice.service.CardService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/card")
@RequiredArgsConstructor
public class CardController {
    private final CardService cardService;

    @PostMapping
    public ResponseEntity<CardResponse> createCard(
            @RequestBody @Valid CreateCardRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(
                CardResponse.from(cardService.createCardDispatch(request, jwt))
        );
    }

    @GetMapping
    public ResponseEntity<List<CardResponse>> getCards(
            @AuthenticationPrincipal Jwt jwt
    ) {
        List<Card> cardList = cardService.getCards(jwt);
        List<CardResponse> response = cardList.stream()
                .map(CardResponse::from)
                .toList();
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/{cardId}/default")
    public ResponseEntity<CardResponse> setDefaultCard(
            @PathVariable UUID cardId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ResponseEntity.ok(
                CardResponse.from(cardService.setDefaultCard(cardId, jwt))
        );
    }

    @DeleteMapping("/{cardId}")
    public ResponseEntity<Void> deleteCard(
            @PathVariable UUID cardId,
            @AuthenticationPrincipal Jwt jwt
            ) {
        cardService.deleteCard(cardId, jwt);
        return ResponseEntity.noContent().build();
    }
}

package com.krekno.paymentservice.entity.dto;

import com.krekno.paymentservice.entity.Card;

import java.time.Instant;
import java.util.UUID;

public record CardResponse(
        UUID id,
        String lastFour,
        String alias,
        Boolean isDefault,
        Instant createdAt
) {
    public static CardResponse from(Card card) {
        return new CardResponse(
                card.getId(),
                card.getLastFour(),
                card.getAlias(),
                card.getIsDefault(),
                card.getCreatedAt()
        );
    }
}

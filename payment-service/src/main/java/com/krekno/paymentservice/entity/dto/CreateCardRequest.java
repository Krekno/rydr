package com.krekno.paymentservice.entity.dto;

public record CreateCardRequest(
        String cardAlias,
        String expireYear,
        String expireMonth,
        String cardNumber,
        String cardHolderName
) { }

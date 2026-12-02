package com.krekno.paymentservice.entity.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateCardRequest(
        @NotBlank String cardAlias,
        @NotBlank String expireYear,
        @NotBlank String expireMonth,
        @NotBlank String cardNumber,
        @NotBlank String cardHolderName
) { }

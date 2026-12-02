package com.krekno.paymentservice.entity.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record BuyerRequest(
        @NotBlank String name,
        @NotBlank String surname,
        @NotBlank String identityNumber,
        @NotBlank @Email String email,
        String gsmNumber,
        String registrationAddress,
        String city,
        String country
) {
}

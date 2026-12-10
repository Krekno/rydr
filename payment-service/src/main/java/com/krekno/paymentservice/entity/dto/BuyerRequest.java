package com.krekno.paymentservice.entity.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record BuyerRequest(
        @NotBlank String name,
        @NotBlank String surname,
        @NotBlank String identityNumber,
        @NotBlank @Email String email,
        @Pattern(regexp = "^$|^\\+?[0-9]{10,15}$",
                message = "GSM number must contain 10-15 digits and may start with +")
        String gsmNumber,
        String registrationAddress,
        String city,
        String country
) {
}

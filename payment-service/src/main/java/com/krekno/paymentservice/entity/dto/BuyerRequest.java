package com.krekno.paymentservice.entity.dto;

public record BuyerRequest(
        String name,
        String surname,
        String identityNumber,
        String email,
        String gsmNumber,
        String registrationAddress,
        String city,
        String country
) {
}

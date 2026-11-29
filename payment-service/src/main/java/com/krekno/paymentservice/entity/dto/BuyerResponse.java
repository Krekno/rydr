package com.krekno.paymentservice.entity.dto;

import com.krekno.paymentservice.entity.Buyer;

import java.util.UUID;

public record BuyerResponse(
        UUID id,
        String name,
        String surname,
        String email,
        String gsmNumber,
        String city,
        String country
) {

    public static BuyerResponse from(Buyer buyer) {
        return new BuyerResponse(
                buyer.getId(),
                buyer.getName(),
                buyer.getSurname(),
                buyer.getEmail(),
                buyer.getGsmNumber(),
                buyer.getCity(),
                buyer.getCountry()
        );
    }
}
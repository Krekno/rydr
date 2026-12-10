package com.krekno.tripservice.dto;

import java.util.UUID;

public record UserSummary(
        UUID id,
        String firstName,
        String lastName,
        String countryCode,
        String phoneNumber
) {
}

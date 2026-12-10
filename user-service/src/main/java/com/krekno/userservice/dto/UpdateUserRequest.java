package com.krekno.userservice.dto;

import com.krekno.userservice.validation.ValidPhoneNumber;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record UpdateUserRequest(@NotBlank String firstName,
                                @NotBlank String lastName,
                                @Pattern(regexp = "^\\+[1-9][0-9]{0,3}$",
                                        message = "Country code must look like +90")
                                String countryCode,
                                @NotBlank @ValidPhoneNumber String phoneNumber) {

    public UpdateUserRequest(String firstName, String lastName, String phoneNumber) {
        this(firstName, lastName, "+90", phoneNumber);
    }
}

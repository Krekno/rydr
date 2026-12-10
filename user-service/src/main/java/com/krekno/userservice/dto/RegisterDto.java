package com.krekno.userservice.dto;

import com.krekno.userservice.validation.ValidPhoneNumber;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterDto(@NotBlank String firstName,
                          @NotBlank String lastName,
                          @NotBlank @Email String email,
                          @NotBlank @Size(min = 8, max = 72) String password,
                          @Pattern(regexp = "^\\+[1-9][0-9]{0,3}$",
                                  message = "Country code must look like +90")
                          String countryCode,
                          @NotBlank @ValidPhoneNumber String phoneNumber) {

    public RegisterDto(String firstName, String lastName, String email, String password, String phoneNumber) {
        this(firstName, lastName, email, password, "+90", phoneNumber);
    }
}

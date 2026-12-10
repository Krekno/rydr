package com.krekno.userservice.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.util.regex.Pattern;

public class PhoneNumberValidator implements ConstraintValidator<ValidPhoneNumber, String> {

    private static final Pattern ALLOWED_CHARACTERS = Pattern.compile("^\\+?[0-9()\\-\\s.]+$");
    private static final int MIN_DIGITS = 7;
    private static final int MAX_DIGITS = 15;

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null || value.isBlank()) {
            return false;
        }

        String trimmed = value.trim();
        if (!ALLOWED_CHARACTERS.matcher(trimmed).matches()) {
            return false;
        }

        long digits = trimmed.chars().filter(Character::isDigit).count();
        return digits >= MIN_DIGITS && digits <= MAX_DIGITS;
    }
}

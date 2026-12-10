package com.krekno.userservice.validation;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PhoneNumberValidatorTest {

    private final PhoneNumberValidator validator = new PhoneNumberValidator();

    @Test
    void acceptsCommonFormatsWithTenToFifteenDigits() {
        assertTrue(validator.isValid("+905551234567", null));
        assertTrue(validator.isValid("05551234567", null));
        assertTrue(validator.isValid("0070070707", null));
        assertTrue(validator.isValid("+90 555 123 45 67", null));
        assertTrue(validator.isValid("(0555) 123-45-67", null));
        assertTrue(validator.isValid("+90.555.123.45.67", null));
        assertTrue(validator.isValid("5551234", null));
    }

    @Test
    void rejectsMissingOrMalformedNumbers() {
        assertFalse(validator.isValid(null, null));
        assertFalse(validator.isValid("", null));
        assertFalse(validator.isValid("   ", null));
        assertFalse(validator.isValid("abc", null));
        assertFalse(validator.isValid("12345", null));
        assertFalse(validator.isValid("+90 555 123 45 67 89 01", null));
        assertFalse(validator.isValid("+90+5551234567", null));
        assertFalse(validator.isValid("555-123-45-67 ext 9", null));
    }
}

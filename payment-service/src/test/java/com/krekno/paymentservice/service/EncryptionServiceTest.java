package com.krekno.paymentservice.service;

import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class EncryptionServiceTest {
    private final EncryptionService service = new EncryptionService(Base64.getEncoder().encodeToString("0123456789abcdef".getBytes()));

    @Test
    void encryptDecryptRoundTripAndUsesFreshIv() {
        String first = service.encrypt("sensitive-value");
        String second = service.encrypt("sensitive-value");

        assertNotEquals(first, second);
        assertEquals("sensitive-value", service.decrypt(first));
        assertEquals("sensitive-value", service.decrypt(second));
    }

    @Test
    void rejectsTamperedCiphertext() {
        byte[] bytes = Base64.getDecoder().decode(service.encrypt("secret"));
        bytes[bytes.length - 1] ^= 1;
        String tampered = Base64.getEncoder().encodeToString(bytes);

        assertThrows(IllegalStateException.class, () -> service.decrypt(tampered));
    }
}

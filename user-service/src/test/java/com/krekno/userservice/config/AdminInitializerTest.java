package com.krekno.userservice.config;

import com.krekno.userservice.entity.User;
import com.krekno.userservice.entity.enums.Role;
import com.krekno.userservice.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminInitializerTest {

    @Mock UserRepository userRepository;
    @Mock PasswordEncoder passwordEncoder;

    private AdminInitializer initializer;

    @BeforeEach
    void setUp() {
        initializer = new AdminInitializer(userRepository, passwordEncoder);
        ReflectionTestUtils.setField(initializer, "adminEmail", "admin@rydr.com");
        ReflectionTestUtils.setField(initializer, "adminPassword", "secret-password");
    }

    @Test
    void createsAdminWhenMissing() {
        when(userRepository.existsByEmail("admin@rydr.com")).thenReturn(false);
        when(passwordEncoder.encode("secret-password")).thenReturn("encoded");

        initializer.run();

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User admin = captor.getValue();
        assertEquals("admin@rydr.com", admin.getEmail());
        assertEquals("encoded", admin.getPassword());
        assertEquals(Role.ROLE_ADMIN, admin.getRole());
        assertEquals("+90", admin.getCountryCode());
        assertEquals("0070070707", admin.getPhoneNumber());
    }

    @Test
    void skipsWhenAdminAlreadyExists() {
        when(userRepository.existsByEmail("admin@rydr.com")).thenReturn(true);

        initializer.run();

        verify(userRepository, never()).save(any());
    }

    @Test
    void skipsWhenPasswordIsNotConfigured() {
        ReflectionTestUtils.setField(initializer, "adminPassword", " ");

        initializer.run();

        verifyNoInteractions(userRepository, passwordEncoder);
    }
}

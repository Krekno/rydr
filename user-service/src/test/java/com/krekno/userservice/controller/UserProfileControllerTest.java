package com.krekno.userservice.controller;

import com.krekno.userservice.dto.UserDto;
import com.krekno.userservice.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class UserProfileControllerTest {

    @Mock UserService userService;

    private MockMvc mockMvc;
    private final UUID userId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new UserProfileController(userService)).build();
    }

    private UsernamePasswordAuthenticationToken principal() {
        return new UsernamePasswordAuthenticationToken(userId.toString(), null);
    }

    @Test
    void getCurrentUserReturnsProfile() throws Exception {
        when(userService.getUserProfile(any()))
                .thenReturn(new UserDto(userId, "Ada", "Lovelace", "ada@example.com", "123", "ROLE_USER"));

        mockMvc.perform(get("/api/users/me").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(userId.toString()))
                .andExpect(jsonPath("$.email").value("ada@example.com"));
    }

    @Test
    void updateCurrentUserReturnsUpdatedProfile() throws Exception {
        when(userService.updateProfile(any(), any()))
                .thenReturn(new UserDto(userId, "Grace", "Hopper", "ada@example.com",
                        "+90", "5551234567", "ROLE_USER"));

        mockMvc.perform(put("/api/users/me")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstName\":\"Grace\",\"lastName\":\"Hopper\",\"countryCode\":\"+90\",\"phoneNumber\":\"5551234567\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Grace"))
                .andExpect(jsonPath("$.countryCode").value("+90"))
                .andExpect(jsonPath("$.phoneNumber").value("5551234567"));
    }

    @Test
    void updateCurrentUserRejectsInvalidPhoneNumber() throws Exception {
        mockMvc.perform(put("/api/users/me")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstName\":\"Grace\",\"lastName\":\"Hopper\",\"phoneNumber\":\"abc\"}"))
                .andExpect(status().isBadRequest());

        verify(userService, never()).updateProfile(any(), any());
    }

    @Test
    void updateCurrentUserRejectsBlankNames() throws Exception {
        mockMvc.perform(put("/api/users/me")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstName\":\"\",\"lastName\":\"Hopper\",\"phoneNumber\":\"+905551234567\"}"))
                .andExpect(status().isBadRequest());

        verify(userService, never()).updateProfile(any(), any());
    }

    @Test
    void changePasswordReturnsNoContent() throws Exception {
        mockMvc.perform(patch("/api/users/me/password")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"old-password\",\"newPassword\":\"new-password\"}"))
                .andExpect(status().isNoContent());

        verify(userService).changePassword(any(), any());
    }

    @Test
    void changePasswordRejectsShortNewPassword() throws Exception {
        mockMvc.perform(patch("/api/users/me/password")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"old-password\",\"newPassword\":\"short\"}"))
                .andExpect(status().isBadRequest());

        verify(userService, never()).changePassword(any(), any());
    }
}

package com.krekno.userservice.controller;

import com.krekno.userservice.dto.AuthResponse;
import com.krekno.userservice.dto.UserDto;
import com.krekno.userservice.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class UserControllerTest {

    @Mock UserService userService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new UserController(userService)).build();
    }

    private static UsernamePasswordAuthenticationToken principal(UUID userId) {
        return new UsernamePasswordAuthenticationToken(userId.toString(), null);
    }

    @Test
    void registerCreatesUserAndReturnsTokens() throws Exception {
        when(userService.authenticateUser(any())).thenReturn(new AuthResponse("refresh-token", "access-token"));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Ada","lastName":"Lovelace","email":"ada@example.com",
                                 "password":"password123","phoneNumber":"+905551234567"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.refreshToken").value("refresh-token"))
                .andExpect(jsonPath("$.accessToken").value("access-token"));

        verify(userService).createUser(any());
        verify(userService).authenticateUser(any());
    }

    @Test
    void registerAcceptsSeparateCountryCode() throws Exception {
        when(userService.authenticateUser(any())).thenReturn(new AuthResponse("r", "a"));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Ada","lastName":"Lovelace","email":"ada4@example.com",
                                 "password":"password123","countryCode":"+1","phoneNumber":"2025550123"}
                                """))
                .andExpect(status().isOk());

        ArgumentCaptor<com.krekno.userservice.dto.RegisterDto> captor =
                ArgumentCaptor.forClass(com.krekno.userservice.dto.RegisterDto.class);
        verify(userService).createUser(captor.capture());
        assertEquals("+1", captor.getValue().countryCode());
        assertEquals("2025550123", captor.getValue().phoneNumber());
    }

    @Test
    void registerAcceptsFormattedPhoneNumber() throws Exception {
        when(userService.authenticateUser(any())).thenReturn(new AuthResponse("r", "a"));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Ada","lastName":"Lovelace","email":"ada2@example.com",
                                 "password":"password123","phoneNumber":"+90 (555) 123-45-67"}
                                """))
                .andExpect(status().isOk());
    }

    @Test
    void registerRejectsInvalidCountryCode() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Ada","lastName":"Lovelace","email":"ada5@example.com",
                                 "password":"password123","countryCode":"90","phoneNumber":"5551234567"}
                                """))
                .andExpect(status().isBadRequest());

        verify(userService, never()).createUser(any());
    }

    @Test
    void registerRejectsInvalidPhoneNumber() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Ada","lastName":"Lovelace","email":"ada3@example.com",
                                 "password":"password123","phoneNumber":"12345"}
                                """))
                .andExpect(status().isBadRequest());

        verify(userService, never()).createUser(any());
    }

    @Test
    void registerRejectsInvalidBodyWithoutTouchingService() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstName\":\"Ada\",\"password\":\"short\"}"))
                .andExpect(status().isBadRequest());

        verify(userService, never()).createUser(any());
    }

    @Test
    void loginReturnsTokens() throws Exception {
        when(userService.authenticateUser(any())).thenReturn(new AuthResponse("r", "a"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ada@example.com\",\"password\":\"password123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value("a"));
    }

    @Test
    void loginRejectsShortPassword() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ada@example.com\",\"password\":\"short\"}"))
                .andExpect(status().isBadRequest());

        verify(userService, never()).authenticateUser(any());
    }

    @Test
    void refreshReturnsTokens() throws Exception {
        when(userService.refreshToken(any())).thenReturn(new AuthResponse("r2", "a2"));

        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"refresh\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.refreshToken").value("r2"))
                .andExpect(jsonPath("$.accessToken").value("a2"));
    }

    @Test
    void logoutDelegatesAuthenticatedPrincipal() throws Exception {
        UUID userId = UUID.randomUUID();

        mockMvc.perform(post("/api/auth/logout").principal(principal(userId)))
                .andExpect(status().isNoContent());

        ArgumentCaptor<org.springframework.security.core.Authentication> captor =
                ArgumentCaptor.forClass(org.springframework.security.core.Authentication.class);
        verify(userService).logout(captor.capture());
        assertEquals(userId.toString(), captor.getValue().getName());
    }

    @Test
    void updateReturnsUpdatedProfile() throws Exception {
        UUID userId = UUID.randomUUID();
        UserDto dto = new UserDto(userId, "Grace", "Hopper", "grace@example.com", "123", "ROLE_USER");
        when(userService.updateProfile(any(), any())).thenReturn(dto);

        mockMvc.perform(put("/api/auth/update")
                        .principal(principal(userId))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Grace","lastName":"Hopper","phoneNumber":"+905551234567"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Grace"))
                .andExpect(jsonPath("$.role").value("ROLE_USER"));
    }

    @Test
    void updateRejectsInvalidPhoneNumber() throws Exception {
        mockMvc.perform(put("/api/auth/update")
                        .principal(principal(UUID.randomUUID()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Grace","lastName":"Hopper","phoneNumber":"abc"}
                                """))
                .andExpect(status().isBadRequest());

        verify(userService, never()).updateProfile(any(), any());
    }

    @Test
    void malformedJsonReturns400() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{not-json"))
                .andExpect(status().isBadRequest());
    }
}

package com.krekno.paymentservice.controller;

import com.krekno.paymentservice.entity.Buyer;
import com.krekno.paymentservice.service.BuyerService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class BuyerControllerTest {

    @Mock BuyerService buyerService;

    private MockMvc mockMvc;
    private final UUID userId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        HandlerMethodArgumentResolver jwtResolver = new HandlerMethodArgumentResolver() {
            @Override
            public boolean supportsParameter(MethodParameter parameter) {
                return parameter.hasParameterAnnotation(AuthenticationPrincipal.class)
                        && Jwt.class.isAssignableFrom(parameter.getParameterType());
            }

            @Override
            public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer mavContainer,
                                          NativeWebRequest webRequest, WebDataBinderFactory binderFactory) {
                return webRequest.getUserPrincipal() instanceof JwtAuthenticationToken auth
                        ? auth.getToken() : null;
            }
        };
        mockMvc = MockMvcBuilders.standaloneSetup(new BuyerController(buyerService))
                .setCustomArgumentResolvers(jwtResolver)
                .build();
    }

    private JwtAuthenticationToken principal() {
        Jwt jwt = Jwt.withTokenValue("token").header("alg", "none")
                .subject(userId.toString()).claim("scope", "ROLE_USER").build();
        return new JwtAuthenticationToken(jwt);
    }

    private Buyer buyer() {
        return Buyer.builder().id(UUID.randomUUID()).userId(userId).name("Ada").surname("Lovelace")
                .email("ada@example.com").gsmNumber("123").city("London").country("UK").build();
    }

    @Test
    void saveBuyerReturnsMappedBody() throws Exception {
        when(buyerService.saveBuyer(any(), any())).thenReturn(buyer());

        mockMvc.perform(post("/api/buyer")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Ada","surname":"Lovelace","identityNumber":"12345678901",
                                 "email":"ada@example.com","gsmNumber":"+905551234567","registrationAddress":"Street",
                                 "city":"London","country":"UK"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Ada"))
                .andExpect(jsonPath("$.email").value("ada@example.com"));
    }

    @Test
    void saveBuyerRejectsInvalidEmail() throws Exception {
        mockMvc.perform(post("/api/buyer")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Ada","surname":"Lovelace","identityNumber":"12345678901",
                                 "email":"not-an-email","city":"London","country":"UK"}
                                """))
                .andExpect(status().isBadRequest());

        verify(buyerService, never()).saveBuyer(any(), any());
    }

    @Test
    void saveBuyerRejectsInvalidGsmNumber() throws Exception {
        mockMvc.perform(post("/api/buyer")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Ada","surname":"Lovelace","identityNumber":"12345678901",
                                 "email":"ada@example.com","gsmNumber":"123","city":"London","country":"UK"}
                                """))
                .andExpect(status().isBadRequest());

        verify(buyerService, never()).saveBuyer(any(), any());
    }

    @Test
    void getBuyerReturnsMappedBody() throws Exception {
        when(buyerService.getBuyer(any())).thenReturn(buyer());

        mockMvc.perform(get("/api/buyer").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.surname").value("Lovelace"));
    }

    @Test
    void deleteBuyerReturnsNoContent() throws Exception {
        mockMvc.perform(delete("/api/buyer").principal(principal()))
                .andExpect(status().isNoContent());

        verify(buyerService).deleteBuyer(any());
    }
}

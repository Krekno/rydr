package com.krekno.paymentservice.controller;

import com.krekno.paymentservice.entity.Card;
import com.krekno.paymentservice.service.CardService;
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

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class CardControllerTest {

    @Mock CardService cardService;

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
        mockMvc = MockMvcBuilders.standaloneSetup(new CardController(cardService))
                .setCustomArgumentResolvers(jwtResolver)
                .build();
    }

    private JwtAuthenticationToken principal() {
        Jwt jwt = Jwt.withTokenValue("token").header("alg", "none")
                .subject(userId.toString()).claim("scope", "ROLE_USER").build();
        return new JwtAuthenticationToken(jwt);
    }

    private Card card() {
        return Card.builder().id(UUID.randomUUID()).userId(userId).cardUserKey("key").cardToken("token")
                .lastFour("4242").alias("Personal").isDefault(true).build();
    }

    @Test
    void createCardReturnsMappedBody() throws Exception {
        when(cardService.createCardDispatch(any(), any())).thenReturn(card());

        mockMvc.perform(post("/api/card")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cardAlias":"Personal","expireYear":"2030","expireMonth":"12",
                                 "cardNumber":"4242424242424242","cardHolderName":"Ada Lovelace"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lastFour").value("4242"))
                .andExpect(jsonPath("$.isDefault").value(true));
    }

    @Test
    void createCardRejectsMissingFields() throws Exception {
        mockMvc.perform(post("/api/card")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cardAlias\":\"Personal\"}"))
                .andExpect(status().isBadRequest());

        verify(cardService, never()).createCardDispatch(any(), any());
    }

    @Test
    void getCardsReturnsMappedList() throws Exception {
        when(cardService.getCards(any())).thenReturn(List.of(card()));

        mockMvc.perform(get("/api/card").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].alias").value("Personal"));
    }

    @Test
    void setDefaultCardReturnsUpdatedCard() throws Exception {
        UUID cardId = UUID.randomUUID();
        Card card = card();
        card.setId(cardId);
        when(cardService.setDefaultCard(eq(cardId), any())).thenReturn(card);

        mockMvc.perform(patch("/api/card/{cardId}/default", cardId).principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(cardId.toString()))
                .andExpect(jsonPath("$.isDefault").value(true));

        verify(cardService).setDefaultCard(eq(cardId), any());
    }

    @Test
    void deleteCardReturnsNoContent() throws Exception {
        UUID cardId = UUID.randomUUID();

        mockMvc.perform(delete("/api/card/{cardId}", cardId).principal(principal()))
                .andExpect(status().isNoContent());

        verify(cardService).deleteCard(eq(cardId), any());
    }
}

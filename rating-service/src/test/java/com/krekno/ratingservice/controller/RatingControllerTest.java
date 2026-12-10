package com.krekno.ratingservice.controller;

import com.krekno.ratingservice.entity.Rating;
import com.krekno.ratingservice.service.RatingService;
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

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class RatingControllerTest {

    @Mock RatingService ratingService;

    private MockMvc mockMvc;
    private final UUID customerId = UUID.randomUUID();
    private final UUID driverId = UUID.randomUUID();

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
        mockMvc = MockMvcBuilders.standaloneSetup(new RatingController(ratingService))
                .setCustomArgumentResolvers(jwtResolver)
                .build();
    }

    private JwtAuthenticationToken principal() {
        Jwt jwt = Jwt.withTokenValue("token").header("alg", "none")
                .subject(customerId.toString()).claim("scope", "ROLE_USER").build();
        return new JwtAuthenticationToken(jwt);
    }

    private Rating rating() {
        return Rating.builder().id(UUID.randomUUID()).tripId(UUID.randomUUID()).customerId(customerId)
                .driverId(driverId).score(5).comment("Great").createdAt(Instant.parse("2026-01-01T10:00:00Z")).build();
    }

    @Test
    void createReturns201AndMappedBody() throws Exception {
        Rating rating = rating();
        when(ratingService.createRating(any(), any())).thenReturn(rating);

        mockMvc.perform(post("/api/ratings")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tripId":"%s","driverId":"%s","score":5,"comment":"Great"}
                                """.formatted(rating.getTripId(), driverId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(rating.getId().toString()))
                .andExpect(jsonPath("$.score").value(5))
                .andExpect(jsonPath("$.driverId").value(driverId.toString()));
    }

    @Test
    void createRejectsMissingTripId() throws Exception {
        mockMvc.perform(post("/api/ratings")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"driverId\":\"" + driverId + "\",\"score\":5}"))
                .andExpect(status().isBadRequest());

        verify(ratingService, never()).createRating(any(), any());
    }

    @Test
    void createRejectsScoreOutsideOneToFive() throws Exception {
        mockMvc.perform(post("/api/ratings")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tripId\":\"" + UUID.randomUUID() + "\",\"driverId\":\"" + driverId + "\",\"score\":6}"))
                .andExpect(status().isBadRequest());

        verify(ratingService, never()).createRating(any(), any());
    }

    @Test
    void updateReturnsMappedRating() throws Exception {
        Rating rating = rating();
        when(ratingService.updateRating(any(), any())).thenReturn(rating);

        mockMvc.perform(put("/api/ratings")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ratingId\":\"" + rating.getId() + "\",\"score\":4,\"comment\":\"OK\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.score").value(5));
    }

    @Test
    void deleteReturnsNoContent() throws Exception {
        UUID id = UUID.randomUUID();

        mockMvc.perform(delete("/api/ratings/{id}", id).principal(principal()))
                .andExpect(status().isNoContent());

        verify(ratingService).deleteRating(eq(id), any());
    }

    @Test
    void customerRatingsAreReturned() throws Exception {
        when(ratingService.getAllRatingsByCustomerId(any())).thenReturn(List.of(rating()));

        mockMvc.perform(get("/api/ratings/customer").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void driverRatingsAreReturned() throws Exception {
        when(ratingService.getAllRatingsByDriverId(driverId)).thenReturn(List.of(rating()));

        mockMvc.perform(get("/api/ratings/driver/{driverId}", driverId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void driverAverageIsReturned() throws Exception {
        when(ratingService.getMeanScore(driverId)).thenReturn(4.5);

        mockMvc.perform(get("/api/ratings/driver/{driverId}/average", driverId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").value(4.5));
    }

    @Test
    void ratingByIdIsReturned() throws Exception {
        Rating rating = rating();
        when(ratingService.getRatingById(rating.getId())).thenReturn(rating);

        mockMvc.perform(get("/api/ratings/{id}", rating.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(rating.getId().toString()));
    }
}

package com.krekno.paymentservice.controller;

import com.krekno.paymentservice.entity.Payment;
import com.krekno.paymentservice.entity.dto.PageResponse;
import com.krekno.paymentservice.entity.dto.PaymentResponse;
import com.krekno.paymentservice.service.RiderPaymentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.MethodParameter;
import org.springframework.data.web.PageableHandlerMethodArgumentResolver;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class PaymentControllerTest {

    @Mock RiderPaymentService riderPaymentService;

    private MockMvc mockMvc;
    private final UUID passengerId = UUID.randomUUID();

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

        mockMvc = MockMvcBuilders.standaloneSetup(new PaymentController(riderPaymentService))
                .setCustomArgumentResolvers(jwtResolver, new PageableHandlerMethodArgumentResolver())
                .build();
    }

    private JwtAuthenticationToken principal() {
        Jwt jwt = Jwt.withTokenValue("token").header("alg", "none")
                .subject(passengerId.toString()).claim("scope", "ROLE_USER").build();
        return new JwtAuthenticationToken(jwt);
    }

    private Payment payment() {
        return Payment.builder().id(UUID.randomUUID()).tripId(UUID.randomUUID()).passengerId(passengerId)
                .status("SUCCESS").amount(new BigDecimal("42.50")).currency("TRY").build();
    }

    @Test
    void myPaymentsReturnsPage() throws Exception {
        Payment payment = payment();
        when(riderPaymentService.listForRider(any(), any())).thenReturn(
                new PageResponse<>(List.of(PaymentResponse.from(payment)), 0, 20, 1, 1));

        mockMvc.perform(get("/api/payments/me").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].status").value("SUCCESS"))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void paymentByIdReturnsOwnPayment() throws Exception {
        Payment payment = payment();
        when(riderPaymentService.getForRider(eq(payment.getId()), any()))
                .thenReturn(PaymentResponse.from(payment));

        mockMvc.perform(get("/api/payments/{id}", payment.getId()).principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(payment.getId().toString()))
                .andExpect(jsonPath("$.passengerId").value(passengerId.toString()));
    }

    @Test
    void paymentByTripReturnsPayment() throws Exception {
        Payment payment = payment();
        when(riderPaymentService.getForTrip(eq(payment.getTripId()), any()))
                .thenReturn(PaymentResponse.from(payment));

        mockMvc.perform(get("/api/payments/trip/{tripId}", payment.getTripId()).principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tripId").value(payment.getTripId().toString()));
    }
}

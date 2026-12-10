package com.krekno.paymentservice.controller;

import com.krekno.paymentservice.entity.Payment;
import com.krekno.paymentservice.entity.dto.PageResponse;
import com.krekno.paymentservice.entity.dto.PaymentResponse;
import com.krekno.paymentservice.entity.dto.PaymentStatsResponse;
import com.krekno.paymentservice.service.AdminPaymentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.web.PageableHandlerMethodArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class AdminPaymentControllerTest {

    @Mock AdminPaymentService adminPaymentService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new AdminPaymentController(adminPaymentService))
                .setCustomArgumentResolvers(new PageableHandlerMethodArgumentResolver())
                .build();
    }

    @Test
    void listReturnsPage() throws Exception {
        Payment payment = Payment.builder().id(UUID.randomUUID()).tripId(UUID.randomUUID())
                .passengerId(UUID.randomUUID()).status("SUCCESS").amount(new BigDecimal("42.50")).currency("TRY").build();
        when(adminPaymentService.list(any())).thenReturn(
                new PageResponse<>(List.of(PaymentResponse.from(payment)), 0, 20, 1, 1));

        mockMvc.perform(get("/api/admin/payments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].status").value("SUCCESS"))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void getReturnsPayment() throws Exception {
        UUID id = UUID.randomUUID();
        Payment payment = Payment.builder().id(id).tripId(UUID.randomUUID()).passengerId(UUID.randomUUID())
                .status("SUCCESS").amount(new BigDecimal("42.50")).build();
        when(adminPaymentService.get(id)).thenReturn(PaymentResponse.from(payment));

        mockMvc.perform(get("/api/admin/payments/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()));
    }

    @Test
    void statsReturnsTotals() throws Exception {
        when(adminPaymentService.stats())
                .thenReturn(new PaymentStatsResponse(4, 2, 1, 1, new BigDecimal("85.00")));

        mockMvc.perform(get("/api/admin/payments/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(4))
                .andExpect(jsonPath("$.success").value(2));
    }
}

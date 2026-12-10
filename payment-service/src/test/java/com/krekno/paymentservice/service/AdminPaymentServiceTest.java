package com.krekno.paymentservice.service;

import com.krekno.paymentservice.entity.Payment;
import com.krekno.paymentservice.repository.PaymentRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminPaymentServiceTest {

    @Mock PaymentRepository paymentRepository;
    @InjectMocks AdminPaymentService service;

    private Payment payment(String status) {
        return Payment.builder().id(UUID.randomUUID()).tripId(UUID.randomUUID()).passengerId(UUID.randomUUID())
                .status(status).amount(new BigDecimal("42.50")).currency("TRY").build();
    }

    @Test
    void listMapsAPage() {
        var pageable = PageRequest.of(0, 20);
        Payment payment = payment("SUCCESS");
        when(paymentRepository.findAll(pageable))
                .thenReturn(new PageImpl<>(List.of(payment), pageable, 1));

        var response = service.list(pageable);

        assertEquals(1, response.content().size());
        assertEquals(payment.getId(), response.content().getFirst().id());
        assertEquals(1, response.totalElements());
    }

    @Test
    void getReturnsPaymentOrNotFound() {
        Payment payment = payment("SUCCESS");
        when(paymentRepository.findById(payment.getId())).thenReturn(Optional.of(payment));
        assertEquals(payment.getId(), service.get(payment.getId()).id());

        UUID missing = UUID.randomUUID();
        when(paymentRepository.findById(missing)).thenReturn(Optional.empty());
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.get(missing)).getStatusCode());
    }

    @Test
    void statsSummarisesStatusesAndRevenue() {
        when(paymentRepository.count()).thenReturn(4L);
        when(paymentRepository.countByStatus("SUCCESS")).thenReturn(2L);
        when(paymentRepository.countByStatus("FAILED")).thenReturn(1L);
        when(paymentRepository.countByStatus("PENDING")).thenReturn(1L);
        when(paymentRepository.sumAmountByStatus("SUCCESS")).thenReturn(new BigDecimal("85.00"));

        var stats = service.stats();

        assertEquals(4, stats.total());
        assertEquals(2, stats.success());
        assertEquals(1, stats.failed());
        assertEquals(1, stats.pending());
        assertEquals(new BigDecimal("85.00"), stats.totalPaidAmount());
    }
}

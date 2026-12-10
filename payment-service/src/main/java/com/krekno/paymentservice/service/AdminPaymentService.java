package com.krekno.paymentservice.service;

import com.krekno.paymentservice.entity.Payment;
import com.krekno.paymentservice.entity.dto.PageResponse;
import com.krekno.paymentservice.entity.dto.PaymentResponse;
import com.krekno.paymentservice.entity.dto.PaymentStatsResponse;
import com.krekno.paymentservice.repository.PaymentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminPaymentService {

    private final PaymentRepository paymentRepository;

    @Transactional(readOnly = true)
    public PageResponse<PaymentResponse> list(Pageable pageable) {
        return PageResponse.from(paymentRepository.findAll(pageable).map(PaymentResponse::from));
    }

    @Transactional(readOnly = true)
    public PaymentResponse get(UUID id) {
        return PaymentResponse.from(paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found")));
    }

    @Transactional(readOnly = true)
    public PaymentStatsResponse stats() {
        return new PaymentStatsResponse(
                paymentRepository.count(),
                paymentRepository.countByStatus("SUCCESS"),
                paymentRepository.countByStatus("FAILED"),
                paymentRepository.countByStatus("PENDING"),
                paymentRepository.sumAmountByStatus("SUCCESS")
        );
    }
}

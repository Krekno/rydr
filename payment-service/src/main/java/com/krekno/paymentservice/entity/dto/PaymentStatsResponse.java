package com.krekno.paymentservice.entity.dto;

import java.math.BigDecimal;

public record PaymentStatsResponse(
        long total,
        long success,
        long failed,
        long pending,
        BigDecimal totalPaidAmount
) {
}

package com.krekno.tripservice.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;

class FareCalculatorTest {
    private final FareCalculator calculator = new FareCalculator();

    @Test
    void calculatesBaseDistanceAndTimeFare() {
        assertEquals(new BigDecimal("90.00"), calculator.calculate(2_000, 600));
    }

    @Test
    void roundsHalfUpToTwoDecimalPlaces() {
        assertEquals(new BigDecimal("40.01"), calculator.calculate(0.5, 0));
    }

    @Test
    void zeroDistanceAndDurationReturnsBaseFare() {
        assertEquals(new BigDecimal("40.00"), calculator.calculate(0, 0));
    }
}

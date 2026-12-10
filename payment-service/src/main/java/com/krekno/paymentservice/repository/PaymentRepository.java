package com.krekno.paymentservice.repository;

import com.krekno.paymentservice.entity.Payment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {
    Optional<Payment> findByTripId(UUID tripId);

    Page<Payment> findByPassengerIdOrderByCreatedAtDesc(UUID passengerId, Pageable pageable);

    Optional<Payment> findByIdAndPassengerId(UUID id, UUID passengerId);

    Optional<Payment> findByTripIdAndPassengerId(UUID tripId, UUID passengerId);

    long countByStatus(String status);

    @Query("select coalesce(sum(p.amount), 0) from Payment p where p.status = :status")
    BigDecimal sumAmountByStatus(@Param("status") String status);
}

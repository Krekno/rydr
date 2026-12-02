package com.krekno.paymentservice.repository;

import com.krekno.paymentservice.entity.Card;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CardRepository extends JpaRepository<Card, UUID> {
    Optional<Card> findByUserIdAndIsDefaultTrue(UUID userId);

    List<Card> findAllByUserId(UUID userId);

    void deleteAllByUserId(UUID userId);
}

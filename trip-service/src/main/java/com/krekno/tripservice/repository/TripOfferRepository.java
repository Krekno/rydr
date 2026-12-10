package com.krekno.tripservice.repository;

import com.krekno.tripservice.entity.TripOffer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface TripOfferRepository extends JpaRepository<TripOffer, UUID> {
    @Query("select o.id from TripOffer o where o.status = 'PENDING' and o.expiresAt <= :now")
    List<UUID> findExpiredOfferIds(@Param("now") Instant now);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from TripOffer o where o.id = :id")
    java.util.Optional<TripOffer> findByIdForUpdate(@Param("id") UUID id);
    java.util.Optional<TripOffer> findFirstByDriverIdAndStatusAndExpiresAtAfter(UUID driverId, String status, Instant now);
    List<TripOffer> findAllByTripIdAndStatus(UUID tripId, String status);
}

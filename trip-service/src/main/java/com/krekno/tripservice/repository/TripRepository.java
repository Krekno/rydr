package com.krekno.tripservice.repository;

import com.krekno.tripservice.entity.Trip;
import org.jspecify.annotations.NullMarked;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import com.krekno.tripservice.entity.enums.TripStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@NullMarked
public interface TripRepository extends JpaRepository<Trip, UUID>, JpaSpecificationExecutor<Trip> {
    Optional<Trip> findById(UUID id);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Trip t where t.id = :id")
    Optional<Trip> findByIdForUpdate(@Param("id") UUID id);

    Page<Trip> findByCustomerIdOrderByCreatedAtDesc(UUID customerId, Pageable pageable);

    Page<Trip> findByDriverIdOrderByCreatedAtDesc(UUID driverId, Pageable pageable);

    Optional<Trip> findFirstByCustomerIdAndStatusInOrderByCreatedAtDesc(
            UUID customerId, Collection<TripStatus> statuses);

    Optional<Trip> findFirstByDriverIdAndStatusInOrderByCreatedAtDesc(
            UUID driverId, Collection<TripStatus> statuses);

    long countByStatus(TripStatus status);

    List<Trip> findTop50ByStatusAndRematchAttemptsLessThanAndLastRematchAtBeforeOrderByLastRematchAtAsc(
            TripStatus status, int maxAttempts, Instant cutoff);
}

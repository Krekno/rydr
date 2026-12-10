package com.krekno.tripservice.repository;

import com.krekno.tripservice.entity.TripCandidate;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface TripCandidateRepository extends JpaRepository<TripCandidate, UUID> {
    List<TripCandidate> findByTripIdOrderByPositionAsc(UUID tripId);

    void deleteByTripId(UUID tripId);
}

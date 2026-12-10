package com.krekno.tripservice.service;

import com.krekno.tripservice.dto.PageResponse;
import com.krekno.tripservice.dto.TripResponse;
import com.krekno.tripservice.dto.TripStatsResponse;
import com.krekno.tripservice.entity.Trip;
import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.repository.TripRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminTripService {

    private final TripRepository tripRepository;

    @Transactional(readOnly = true)
    public PageResponse<TripResponse> list(TripStatus status, UUID customerId, UUID driverId, Pageable pageable) {
        Specification<Trip> spec = (root, query, cb) -> cb.conjunction();
        if (status != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));
        }
        if (customerId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("customerId"), customerId));
        }
        if (driverId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("driverId"), driverId));
        }
        return PageResponse.from(tripRepository.findAll(spec, pageable).map(TripResponse::from));
    }

    @Transactional(readOnly = true)
    public TripResponse get(UUID id) {
        return TripResponse.from(tripRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Trip not found")));
    }

    @Transactional(readOnly = true)
    public TripStatsResponse stats() {
        return new TripStatsResponse(
                tripRepository.count(),
                tripRepository.countByStatus(TripStatus.REQUESTED),
                tripRepository.countByStatus(TripStatus.NO_DRIVER_AVAILABLE),
                tripRepository.countByStatus(TripStatus.DRIVER_ASSIGNED),
                tripRepository.countByStatus(TripStatus.DRIVER_ARRIVED),
                tripRepository.countByStatus(TripStatus.IN_PROGRESS),
                tripRepository.countByStatus(TripStatus.COMPLETED),
                tripRepository.countByStatus(TripStatus.CANCELLED)
        );
    }
}

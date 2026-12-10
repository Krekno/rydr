package com.krekno.tripservice.service;

import com.krekno.tripservice.entity.Trip;
import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.repository.TripRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminTripServiceTest {

    @Mock TripRepository tripRepository;
    @InjectMocks AdminTripService service;

    @Test
    void listAppliesFiltersAndMapsPage() {
        Pageable pageable = PageRequest.of(0, 20);
        Trip trip = Trip.builder().id(UUID.randomUUID()).customerId(UUID.randomUUID())
                .driverId(UUID.randomUUID()).status(TripStatus.COMPLETED).build();
        when(tripRepository.findAll(any(Specification.class), eq(pageable)))
                .thenReturn(new PageImpl<>(List.of(trip), pageable, 1));

        var response = service.list(TripStatus.COMPLETED, trip.getCustomerId(), trip.getDriverId(), pageable);

        assertEquals(1, response.content().size());
        assertEquals(trip.getId(), response.content().getFirst().id());
        assertEquals(1, response.totalElements());
    }

    @Test
    void getReturnsTripOrNotFound() {
        UUID id = UUID.randomUUID();
        Trip trip = Trip.builder().id(id).status(TripStatus.REQUESTED).build();
        when(tripRepository.findById(id)).thenReturn(Optional.of(trip));
        assertEquals(id, service.get(id).id());

        UUID missing = UUID.randomUUID();
        when(tripRepository.findById(missing)).thenReturn(Optional.empty());
        assertEquals(HttpStatus.NOT_FOUND, assertThrows(ResponseStatusException.class,
                () -> service.get(missing)).getStatusCode());
    }

    @Test
    void statsCountEveryStatus() {
        when(tripRepository.count()).thenReturn(10L);
        for (TripStatus status : TripStatus.values()) {
            when(tripRepository.countByStatus(status)).thenReturn(1L);
        }

        var stats = service.stats();

        assertEquals(10, stats.total());
        assertEquals(1, stats.requested());
        assertEquals(1, stats.noDriverAvailable());
        assertEquals(1, stats.driverAssigned());
        assertEquals(1, stats.driverArrived());
        assertEquals(1, stats.inProgress());
        assertEquals(1, stats.completed());
        assertEquals(1, stats.cancelled());
    }
}

package com.krekno.tripservice.repository;

import com.krekno.tripservice.entity.DriverReservation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.UUID;

public interface DriverReservationRepository extends JpaRepository<DriverReservation, UUID> {
    @Modifying
    @Query(value = "insert into driver_reservations (driver_id, trip_id, offer_id, reserved_until) values (:driverId, :tripId, :offerId, :until) "
            + "on conflict (driver_id) do update set trip_id = excluded.trip_id, offer_id = excluded.offer_id, reserved_until = excluded.reserved_until "
            + "where driver_reservations.reserved_until is not null and driver_reservations.reserved_until < now()",
            nativeQuery = true)
    int claim(@Param("driverId") UUID driverId, @Param("tripId") UUID tripId,
              @Param("offerId") UUID offerId, @Param("until") Instant until);
    void deleteByDriverIdAndTripId(UUID driverId, UUID tripId);
    void deleteByTripId(UUID tripId);
    void deleteByReservedUntilBefore(Instant now);

    @Modifying
    @Query(value = "delete from driver_reservations r using trips t "
            + "where r.trip_id = t.id and t.status in ('COMPLETED', 'CANCELLED', 'NO_DRIVER_AVAILABLE')",
            nativeQuery = true)
    int deleteForTerminalTrips();
}

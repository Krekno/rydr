package com.krekno.tripservice.service;

import com.krekno.tripservice.config.OsrmClient;
import com.krekno.tripservice.dto.OsrmResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class OsrmService {

    private final OsrmClient osrmClient;

    public OsrmResponse.Route calculateRoute(
            double pickupLat,
            double pickupLon,
            double destinationLat,
            double destinationLon
    ) {
        String coordinates = coordinates(pickupLat, pickupLon, destinationLat, destinationLon);
        return firstRoute(osrmClient.getRoute(coordinates, false));
    }

    public OsrmResponse.Route calculateRouteWithGeometry(
            double pickupLat,
            double pickupLon,
            double destinationLat,
            double destinationLon
    ) {
        String coordinates = coordinates(pickupLat, pickupLon, destinationLat, destinationLon);
        return firstRoute(osrmClient.getRouteWithGeometry(coordinates, "full", "geojson"));
    }

    private static String coordinates(double pickupLat, double pickupLon,
                                      double destinationLat, double destinationLon) {
        return String.format(
                Locale.US,
                "%f,%f;%f,%f",
                pickupLon,
                pickupLat,
                destinationLon,
                destinationLat
        );
    }

    private static OsrmResponse.Route firstRoute(OsrmResponse response) {
        if (response == null ||
                !"Ok".equals(response.code()) ||
                response.routes() == null ||
                response.routes().isEmpty()) {
            throw new IllegalStateException("Unable to calculate route");
        }
        return response.routes().getFirst();
    }
}

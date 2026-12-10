package com.krekno.tripservice.dto;

import java.util.List;

public record OsrmResponse(
        String code,
        List<Route> routes
) {
    public record Route(
            double distance,
            double duration,
            Geometry geometry
    ) {
        public Route(double distance, double duration) {
            this(distance, duration, null);
        }
    }

    public record Geometry(
            String type,
            List<List<Double>> coordinates
    ) {
    }
}

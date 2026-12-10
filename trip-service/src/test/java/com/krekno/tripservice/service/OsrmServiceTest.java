package com.krekno.tripservice.service;

import com.krekno.tripservice.config.OsrmClient;
import com.krekno.tripservice.dto.OsrmResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OsrmServiceTest {

    @Mock OsrmClient osrmClient;
    @InjectMocks OsrmService service;

    @Test
    void returnsRouteWithGeoJsonGeometry() {
        OsrmResponse.Geometry geometry = new OsrmResponse.Geometry("LineString",
                List.of(List.of(29.0, 41.0), List.of(29.1, 41.1)));
        OsrmResponse.Route route = new OsrmResponse.Route(1200.0, 300.0, geometry);
        when(osrmClient.getRouteWithGeometry("29.000000,41.000000;29.100000,41.100000", "full", "geojson"))
                .thenReturn(new OsrmResponse("Ok", List.of(route)));

        assertEquals(route, service.calculateRouteWithGeometry(41.0, 29.0, 41.1, 29.1));
        verify(osrmClient).getRouteWithGeometry(
                eq("29.000000,41.000000;29.100000,41.100000"), eq("full"), eq("geojson"));
    }

    @Test
    void returnsFirstRouteAndFormatsCoordinatesLonLat() {
        OsrmResponse.Route route = new OsrmResponse.Route(1200.0, 300.0);
        when(osrmClient.getRoute("29.000000,41.000000;29.100000,41.100000", false))
                .thenReturn(new OsrmResponse("Ok", List.of(route)));

        assertEquals(route, service.calculateRoute(41.0, 29.0, 41.1, 29.1));
        verify(osrmClient).getRoute(eq("29.000000,41.000000;29.100000,41.100000"), anyBoolean());
    }

    @Test
    void rejectsNullResponse() {
        when(osrmClient.getRoute(org.mockito.ArgumentMatchers.anyString(), anyBoolean())).thenReturn(null);

        assertThrows(IllegalStateException.class, () -> service.calculateRoute(0, 0, 1, 1));
    }

    @Test
    void rejectsNonOkCode() {
        when(osrmClient.getRoute(org.mockito.ArgumentMatchers.anyString(), anyBoolean()))
                .thenReturn(new OsrmResponse("NoRoute", List.of()));

        assertThrows(IllegalStateException.class, () -> service.calculateRoute(0, 0, 1, 1));
    }

    @Test
    void rejectsEmptyRoutes() {
        when(osrmClient.getRoute(org.mockito.ArgumentMatchers.anyString(), anyBoolean()))
                .thenReturn(new OsrmResponse("Ok", List.of()));

        assertThrows(IllegalStateException.class, () -> service.calculateRoute(0, 0, 1, 1));
    }

    @Test
    void rejectsNullRoutes() {
        when(osrmClient.getRoute(org.mockito.ArgumentMatchers.anyString(), anyBoolean()))
                .thenReturn(new OsrmResponse("Ok", null));

        assertThrows(IllegalStateException.class, () -> service.calculateRoute(0, 0, 1, 1));
    }
}

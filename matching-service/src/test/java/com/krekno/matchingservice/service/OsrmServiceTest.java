package com.krekno.matchingservice.service;

import com.krekno.matchingservice.client.OsrmClient;
import com.krekno.matchingservice.dto.OsrmResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OsrmServiceTest {

    @Mock OsrmClient osrmClient;
    @InjectMocks OsrmService service;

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
        when(osrmClient.getRoute(anyString(), anyBoolean())).thenReturn(null);

        assertThrows(IllegalStateException.class, () -> service.calculateRoute(0, 0, 1, 1));
    }

    @Test
    void rejectsNonOkCode() {
        when(osrmClient.getRoute(anyString(), anyBoolean()))
                .thenReturn(new OsrmResponse("NoRoute", List.of()));

        assertThrows(IllegalStateException.class, () -> service.calculateRoute(0, 0, 1, 1));
    }

    @Test
    void rejectsEmptyRoutes() {
        when(osrmClient.getRoute(anyString(), anyBoolean()))
                .thenReturn(new OsrmResponse("Ok", List.of()));

        assertThrows(IllegalStateException.class, () -> service.calculateRoute(0, 0, 1, 1));
    }

    @Test
    void rejectsNullRoutes() {
        when(osrmClient.getRoute(anyString(), anyBoolean()))
                .thenReturn(new OsrmResponse("Ok", null));

        assertThrows(IllegalStateException.class, () -> service.calculateRoute(0, 0, 1, 1));
    }
}

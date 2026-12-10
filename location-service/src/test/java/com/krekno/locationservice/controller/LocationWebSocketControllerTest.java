package com.krekno.locationservice.controller;

import com.krekno.locationservice.dto.DriverLocationPingRequest;
import com.krekno.locationservice.service.LocationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.MessagingException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class LocationWebSocketControllerTest {

    @Mock
    private LocationService locationService;

    @InjectMocks
    private LocationWebSocketController controller;

    @Test
    void pingLocation_delegatesForAuthenticatedDriver() {
        UUID driverId = UUID.randomUUID();
        DriverLocationPingRequest request = request(driverId);

        controller.pingLocation(request,
                new UsernamePasswordAuthenticationToken(driverId.toString(), null));

        verify(locationService).updateDriverLocation(request);
    }

    @Test
    void pingLocation_rejectsPingForAnotherDriver() {
        DriverLocationPingRequest request = request(UUID.randomUUID());
        var authentication = new UsernamePasswordAuthenticationToken(UUID.randomUUID().toString(), null);

        assertThrows(MessagingException.class, () -> controller.pingLocation(request, authentication));

        verifyNoInteractions(locationService);
    }

    @Test
    void pingLocation_rejectsMissingAuthentication() {
        DriverLocationPingRequest request = request(UUID.randomUUID());

        assertThrows(MessagingException.class, () -> controller.pingLocation(request, null));

        verifyNoInteractions(locationService);
    }

    private static DriverLocationPingRequest request(UUID driverId) {
        return DriverLocationPingRequest.builder()
                .driverId(driverId)
                .latitude(41.01)
                .longitude(28.97)
                .bearing(45.0f)
                .speed(30.0)
                .build();
    }
}

package com.krekno.tripservice.controller;

import com.krekno.tripservice.dto.DriverOfferResponse;
import com.krekno.tripservice.dto.OsrmResponse;
import com.krekno.tripservice.dto.RiderSummary;
import com.krekno.tripservice.dto.TripRouteResponse;
import com.krekno.tripservice.entity.Trip;
import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.service.DriverOfferService;
import com.krekno.tripservice.service.TripService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.MethodParameter;
import org.springframework.data.web.PageableHandlerMethodArgumentResolver;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class TripControllerTest {

    @Mock TripService tripService;
    @Mock DriverOfferService driverOfferService;

    private MockMvc mockMvc;
    private final UUID userId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        HandlerMethodArgumentResolver jwtResolver = new HandlerMethodArgumentResolver() {
            @Override
            public boolean supportsParameter(MethodParameter parameter) {
                return parameter.hasParameterAnnotation(AuthenticationPrincipal.class)
                        && Jwt.class.isAssignableFrom(parameter.getParameterType());
            }

            @Override
            public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer mavContainer,
                                          NativeWebRequest webRequest, WebDataBinderFactory binderFactory) {
                return webRequest.getUserPrincipal() instanceof JwtAuthenticationToken auth
                        ? auth.getToken() : null;
            }
        };

        mockMvc = MockMvcBuilders.standaloneSetup(new TripController(tripService, driverOfferService))
                .setCustomArgumentResolvers(jwtResolver, new PageableHandlerMethodArgumentResolver())
                .build();
    }

    private JwtAuthenticationToken principal() {
        Jwt jwt = Jwt.withTokenValue("token").header("alg", "none")
                .subject(userId.toString()).claim("scope", "ROLE_USER").build();
        return new JwtAuthenticationToken(jwt);
    }

    private Trip trip(TripStatus status) {
        return Trip.builder().id(UUID.randomUUID()).customerId(userId).driverId(UUID.randomUUID())
                .status(status).pickupLatitude(41.0).pickupLongitude(29.0)
                .destinationLatitude(41.1).destinationLongitude(29.1)
                .fare(new BigDecimal("42.50")).build();
    }

    @Test
    void currentOfferReturnsPayload() throws Exception {
        UUID offerId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        Instant expiresAt = Instant.parse("2026-12-03T10:00:20Z");
        when(driverOfferService.currentOffer(any()))
                .thenReturn(new DriverOfferResponse(offerId, tripId, userId, 125.0, expiresAt));

        mockMvc.perform(get("/api/trip/offers/current").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.offerId").value(offerId.toString()))
                .andExpect(jsonPath("$.tripId").value(tripId.toString()))
                .andExpect(jsonPath("$.duration").value(125.0));
    }

    @Test
    void acceptOfferReturnsUpdatedTrip() throws Exception {
        UUID offerId = UUID.randomUUID();
        when(driverOfferService.accept(eq(offerId), any()))
                .thenReturn(com.krekno.tripservice.dto.TripResponse.from(trip(TripStatus.DRIVER_ASSIGNED)));

        mockMvc.perform(post("/api/trip/offers/{offerId}/accept", offerId).principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRIVER_ASSIGNED"));
    }

    @Test
    void rejectOfferReturnsNoContent() throws Exception {
        UUID offerId = UUID.randomUUID();

        mockMvc.perform(post("/api/trip/offers/{offerId}/reject", offerId).principal(principal()))
                .andExpect(status().isNoContent());

        verify(driverOfferService).reject(eq(offerId), any());
    }

    @Test
    void createTripReturnsTrip() throws Exception {
        when(tripService.createTrip(any(), any())).thenReturn(trip(TripStatus.REQUESTED));

        mockMvc.perform(post("/api/trip")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"pickupLatitude":41.0,"pickupLongitude":29.0,
                                 "destinationLatitude":41.1,"destinationLongitude":29.1}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REQUESTED"))
                .andExpect(jsonPath("$.fare").isNumber());
    }

    @Test
    void createTripRejectsMissingCoordinates() throws Exception {
        mockMvc.perform(post("/api/trip")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pickupLatitude\":41.0}"))
                .andExpect(status().isBadRequest());

        verify(tripService, never()).createTrip(any(), any());
    }

    @Test
    void createTripRejectsOutOfRangeLatitude() throws Exception {
        mockMvc.perform(post("/api/trip")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"pickupLatitude":91.0,"pickupLongitude":29.0,
                                 "destinationLatitude":41.1,"destinationLongitude":29.1}
                                """))
                .andExpect(status().isBadRequest());

        verify(tripService, never()).createTrip(any(), any());
    }

    @Test
    void estimateReturnsDistanceAndFare() throws Exception {
        when(tripService.estimate(any(), any()))
                .thenReturn(new com.krekno.tripservice.dto.TripEstimateResponse(2000, 600,
                        new BigDecimal("87.00"), "TRY"));

        mockMvc.perform(post("/api/trip/estimate")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"pickupLatitude":41.0,"pickupLongitude":29.0,
                                 "destinationLatitude":41.1,"destinationLongitude":29.1}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.distanceMeters").value(2000.0))
                .andExpect(jsonPath("$.durationSeconds").value(600.0))
                .andExpect(jsonPath("$.currency").value("TRY"));
    }

    @Test
    void estimateRejectsInvalidCoordinates() throws Exception {
        mockMvc.perform(post("/api/trip/estimate")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"pickupLatitude\":91.0}"))
                .andExpect(status().isBadRequest());

        verify(tripService, never()).estimate(any(), any());
    }

    @Test
    void routeReturnsGeoJsonGeometry() throws Exception {
        OsrmResponse.Geometry geometry = new OsrmResponse.Geometry("LineString",
                List.of(List.of(29.0, 41.0), List.of(29.1, 41.1)));
        when(tripService.calculateRoute(any(), any()))
                .thenReturn(new TripRouteResponse(2000, 600, geometry));

        mockMvc.perform(post("/api/trip/route")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"pickupLatitude":41.0,"pickupLongitude":29.0,
                                 "destinationLatitude":41.1,"destinationLongitude":29.1}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.distanceMeters").value(2000.0))
                .andExpect(jsonPath("$.geometry.type").value("LineString"))
                .andExpect(jsonPath("$.geometry.coordinates.length()").value(2));
    }

    @Test
    void activeTripReturnsTrip() throws Exception {
        when(tripService.getActiveTrip(any()))
                .thenReturn(com.krekno.tripservice.dto.TripResponse.from(trip(TripStatus.DRIVER_ASSIGNED)));

        mockMvc.perform(get("/api/trip/active").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRIVER_ASSIGNED"));
    }

    @Test
    void riderSummaryReturnsProfile() throws Exception {
        UUID tripId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        when(tripService.getRiderSummary(eq(tripId), any()))
                .thenReturn(new RiderSummary(customerId, "Ada", "Lovelace", "+90", "5551234567"));

        mockMvc.perform(get("/api/trip/{id}/rider", tripId).principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("Ada"))
                .andExpect(jsonPath("$.countryCode").value("+90"));
    }

    @Test
    void customerHistoryReturnsPage() throws Exception {
        Trip trip = trip(TripStatus.COMPLETED);
        when(tripService.getCustomerHistory(any(), any())).thenReturn(
                new com.krekno.tripservice.dto.PageResponse<>(
                        java.util.List.of(com.krekno.tripservice.dto.TripResponse.from(trip)), 0, 20, 1, 1));

        mockMvc.perform(get("/api/trip/history").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void driverHistoryReturnsPage() throws Exception {
        Trip trip = trip(TripStatus.COMPLETED);
        when(tripService.getDriverHistory(any(), any())).thenReturn(
                new com.krekno.tripservice.dto.PageResponse<>(
                        java.util.List.of(com.krekno.tripservice.dto.TripResponse.from(trip)), 0, 20, 1, 1));

        mockMvc.perform(get("/api/trip/history/driver").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].status").value("COMPLETED"));
    }

    @Test
    void getTripReturnsTrip() throws Exception {
        UUID tripId = UUID.randomUUID();
        when(tripService.getTrip(eq(tripId), any())).thenReturn(trip(TripStatus.DRIVER_ARRIVED));

        mockMvc.perform(get("/api/trip/{id}", tripId).principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRIVER_ARRIVED"));
    }

    @Test
    void arriveStartCancelCompleteReturnUpdatedTrip() throws Exception {
        UUID tripId = UUID.randomUUID();
        when(tripService.arriveAtPickup(eq(tripId), any())).thenReturn(trip(TripStatus.DRIVER_ARRIVED));
        when(tripService.startTrip(eq(tripId), any())).thenReturn(trip(TripStatus.IN_PROGRESS));
        when(tripService.cancelTrip(eq(tripId), any())).thenReturn(trip(TripStatus.CANCELLED));
        when(tripService.completeTrip(eq(tripId), any())).thenReturn(trip(TripStatus.COMPLETED));

        mockMvc.perform(post("/api/trip/arrived/{id}", tripId).principal(principal()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DRIVER_ARRIVED"));
        mockMvc.perform(post("/api/trip/start/{id}", tripId).principal(principal()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        mockMvc.perform(post("/api/trip/cancel/{id}", tripId).principal(principal()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
        mockMvc.perform(post("/api/trip/complete/{id}", tripId).principal(principal()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMPLETED"));
    }

    @Test
    void invalidUuidPathReturns400() throws Exception {
        mockMvc.perform(get("/api/trip/not-a-uuid").principal(principal()))
                .andExpect(status().isBadRequest());
    }
}

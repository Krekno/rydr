package com.krekno.userservice.controller;

import com.krekno.userservice.dto.DriverResponseDto;
import com.krekno.userservice.dto.VehicleDto;
import com.krekno.userservice.entity.enums.DriverStatus;
import com.krekno.userservice.service.DriverService;
import com.krekno.userservice.service.VehicleService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class DriverControllerTest {

    @Mock DriverService driverService;
    @Mock VehicleService vehicleService;

    private MockMvc mockMvc;
    private final UUID userId = UUID.randomUUID();
    private final UUID driverId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new DriverController(driverService, vehicleService)).build();
    }

    private UsernamePasswordAuthenticationToken principal() {
        return new UsernamePasswordAuthenticationToken(userId.toString(), null);
    }

    private DriverResponseDto response() {
        return new DriverResponseDto(driverId, userId, "Ada", "Lovelace", "ada@example.com", "123",
                DriverStatus.AVAILABLE, 4.8f, 12, true, null, List.of());
    }

    @Test
    void applyReturnsCreatedDriver() throws Exception {
        when(driverService.applyAsDriver(any())).thenReturn(response());

        mockMvc.perform(post("/api/drivers/apply").principal(principal()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(driverId.toString()))
                .andExpect(jsonPath("$.status").value("AVAILABLE"));
    }

    @Test
    void getMeReturnsProfile() throws Exception {
        when(driverService.getMyDriverProfile(any())).thenReturn(response());

        mockMvc.perform(get("/api/drivers/me").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(userId.toString()));
    }

    @Test
    void updateStatusDelegatesParsedEnum() throws Exception {
        when(driverService.updateStatus(any(), eq(DriverStatus.AVAILABLE))).thenReturn(response());

        mockMvc.perform(patch("/api/drivers/me/status")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"AVAILABLE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("AVAILABLE"));

        verify(driverService).updateStatus(any(), eq(DriverStatus.AVAILABLE));
    }

    @Test
    void updateStatusRejectsUnknownEnum() throws Exception {
        mockMvc.perform(patch("/api/drivers/me/status")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"FLYING\"}"))
                .andExpect(status().isBadRequest());

        verify(driverService, never()).updateStatus(any(), any());
    }

    @Test
    void updateStatusRejectsNullStatus() throws Exception {
        mockMvc.perform(patch("/api/drivers/me/status")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());

        verify(driverService, never()).updateStatus(any(), any());
    }

    @Test
    void getDriverByIdReturnsProfile() throws Exception {
        when(driverService.getDriverById(driverId)).thenReturn(response());

        mockMvc.perform(get("/api/drivers/{id}", driverId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(driverId.toString()));
    }

    @Test
    void addVehicleReturnsCreatedVehicle() throws Exception {
        VehicleDto vehicle = new VehicleDto(UUID.randomUUID(), "Toyota", "Corolla", 2022, "White", "34ABC34");
        when(vehicleService.addVehicle(any(), any())).thenReturn(vehicle);

        mockMvc.perform(post("/api/drivers/me/vehicles")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"make":"Toyota","model":"Corolla","year":2022,"color":"White","licensePlate":"34ABC34"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.licensePlate").value("34ABC34"));
    }

    @Test
    void addVehicleRejectsInvalidBody() throws Exception {
        mockMvc.perform(post("/api/drivers/me/vehicles")
                        .principal(principal())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"make\":\"\",\"model\":\"Corolla\",\"color\":\"White\"}"))
                .andExpect(status().isBadRequest());

        verify(vehicleService, never()).addVehicle(any(), any());
    }

    @Test
    void getVehiclesReturnsList() throws Exception {
        when(vehicleService.getDriverVehicles(any()))
                .thenReturn(List.of(new VehicleDto(UUID.randomUUID(), "Toyota", "Corolla", 2022, "White", "34ABC34")));

        mockMvc.perform(get("/api/drivers/me/vehicles").principal(principal()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].make").value("Toyota"));
    }

    @Test
    void deleteVehicleReturnsNoContent() throws Exception {
        UUID vehicleId = UUID.randomUUID();

        mockMvc.perform(delete("/api/drivers/me/vehicles/{id}", vehicleId).principal(principal()))
                .andExpect(status().isNoContent());

        verify(vehicleService).deleteVehicle(any(), eq(vehicleId));
    }
}

package com.krekno.userservice.controller;

import com.krekno.userservice.dto.DriverResponseDto;
import com.krekno.userservice.entity.enums.DriverStatus;
import com.krekno.userservice.service.DriverService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class AdminControllerTest {

    @Mock DriverService driverService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new AdminController(driverService)).build();
    }

    private DriverResponseDto response(boolean verified) {
        return new DriverResponseDto(UUID.randomUUID(), UUID.randomUUID(), "Ada", "Lovelace",
                "ada@example.com", "123", DriverStatus.OFFLINE, 5.0f, 0, verified, null, List.of());
    }

    @Test
    void listDriversForwardsVerifiedFilter() throws Exception {
        when(driverService.getAllDrivers(true)).thenReturn(List.of(response(true)));

        mockMvc.perform(get("/api/admin/drivers").param("verified", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].isVerified").value(true));

        verify(driverService).getAllDrivers(true);
    }

    @Test
    void listDriversWithoutFilterReturnsAll() throws Exception {
        when(driverService.getAllDrivers(null)).thenReturn(List.of());

        mockMvc.perform(get("/api/admin/drivers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        verify(driverService).getAllDrivers(null);
    }

    @Test
    void verifyDriverDefaultsToTrue() throws Exception {
        UUID driverId = UUID.randomUUID();
        when(driverService.verifyDriver(driverId, true)).thenReturn(response(true));

        mockMvc.perform(patch("/api/admin/drivers/{id}/verify", driverId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isVerified").value(true));

        verify(driverService).verifyDriver(driverId, true);
    }

    @Test
    void verifyDriverAcceptsExplicitFalse() throws Exception {
        UUID driverId = UUID.randomUUID();
        when(driverService.verifyDriver(driverId, false)).thenReturn(response(false));

        mockMvc.perform(patch("/api/admin/drivers/{id}/verify", driverId).param("verified", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isVerified").value(false));

        verify(driverService).verifyDriver(driverId, false);
    }
}

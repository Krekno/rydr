package com.krekno.userservice.controller;

import com.krekno.userservice.dto.DriverResponseDto;
import com.krekno.userservice.dto.UserDto;
import com.krekno.userservice.entity.enums.DriverStatus;
import com.krekno.userservice.service.DriverService;
import com.krekno.userservice.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class InternalControllerTest {

    @Mock UserService userService;
    @Mock DriverService driverService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new InternalController(userService, driverService)).build();
    }

    private DriverResponseDto driver(UUID id) {
        return new DriverResponseDto(id, UUID.randomUUID(), "Ada", "Lovelace", "ada@example.com",
                "123", DriverStatus.AVAILABLE, 4.5f, 3, true, null, List.of());
    }

    @Test
    void getUserByIdReturnsPublicFields() throws Exception {
        UUID id = UUID.randomUUID();
        when(userService.getUserById(id))
                .thenReturn(new UserDto(id, "Ada", "Lovelace", "ada@example.com", "123", "ROLE_USER"));

        mockMvc.perform(get("/api/internal/users/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ada@example.com"));
    }

    @Test
    void getDriverByIdReturnsDriver() throws Exception {
        UUID id = UUID.randomUUID();
        when(driverService.getDriverById(id)).thenReturn(driver(id));

        mockMvc.perform(get("/api/internal/drivers/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()));
    }

    @Test
    void updateDriverStatusDelegates() throws Exception {
        UUID id = UUID.randomUUID();
        when(driverService.setDriverStatusInternal(id, DriverStatus.ON_TRIP)).thenReturn(driver(id));

        mockMvc.perform(patch("/api/internal/drivers/{id}/status", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"ON_TRIP\"}"))
                .andExpect(status().isOk());

        verify(driverService).setDriverStatusInternal(id, DriverStatus.ON_TRIP);
    }

    @Test
    void updateDriverRatingDelegates() throws Exception {
        UUID id = UUID.randomUUID();
        when(driverService.updateRating(id, 5)).thenReturn(driver(id));

        mockMvc.perform(post("/api/internal/drivers/{id}/ratings", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5}"))
                .andExpect(status().isOk());

        verify(driverService).updateRating(id, 5);
    }
}

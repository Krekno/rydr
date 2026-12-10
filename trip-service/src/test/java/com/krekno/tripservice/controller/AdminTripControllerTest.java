package com.krekno.tripservice.controller;

import com.krekno.tripservice.dto.PageResponse;
import com.krekno.tripservice.dto.TripResponse;
import com.krekno.tripservice.dto.TripStatsResponse;
import com.krekno.tripservice.entity.Trip;
import com.krekno.tripservice.entity.enums.TripStatus;
import com.krekno.tripservice.service.AdminTripService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.web.PageableHandlerMethodArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class AdminTripControllerTest {

    @Mock AdminTripService adminTripService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new AdminTripController(adminTripService))
                .setCustomArgumentResolvers(new PageableHandlerMethodArgumentResolver())
                .build();
    }

    @Test
    void listReturnsPage() throws Exception {
        Trip trip = Trip.builder().id(UUID.randomUUID()).status(TripStatus.COMPLETED).build();
        when(adminTripService.list(eq(TripStatus.COMPLETED), any(), any(), any()))
                .thenReturn(new PageResponse<>(List.of(TripResponse.from(trip)), 0, 20, 1, 1));

        mockMvc.perform(get("/api/admin/trips").param("status", "COMPLETED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void getReturnsTrip() throws Exception {
        UUID id = UUID.randomUUID();
        when(adminTripService.get(id))
                .thenReturn(TripResponse.from(Trip.builder().id(id).status(TripStatus.REQUESTED).build()));

        mockMvc.perform(get("/api/admin/trips/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()));
    }

    @Test
    void statsReturnsCounts() throws Exception {
        when(adminTripService.stats()).thenReturn(new TripStatsResponse(10, 1, 1, 1, 1, 1, 4, 1));

        mockMvc.perform(get("/api/admin/trips/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(10))
                .andExpect(jsonPath("$.completed").value(4));
    }
}

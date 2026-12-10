package com.krekno.userservice.controller;

import com.krekno.userservice.dto.PageResponse;
import com.krekno.userservice.dto.UserDto;
import com.krekno.userservice.service.UserService;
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
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class AdminUserControllerTest {

    @Mock UserService userService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new AdminUserController(userService))
                .setCustomArgumentResolvers(new PageableHandlerMethodArgumentResolver())
                .build();
    }

    @Test
    void listUsersReturnsPage() throws Exception {
        UserDto user = new UserDto(UUID.randomUUID(), "Ada", "Lovelace", "ada@example.com", "123", "ROLE_USER");
        when(userService.listUsers(any())).thenReturn(new PageResponse<>(List.of(user), 0, 20, 1, 1));

        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].email").value("ada@example.com"))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void getUserReturnsUser() throws Exception {
        UUID id = UUID.randomUUID();
        when(userService.getUserById(id))
                .thenReturn(new UserDto(id, "Ada", "Lovelace", "ada@example.com", "123", "ROLE_USER"));

        mockMvc.perform(get("/api/admin/users/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()));
    }
}

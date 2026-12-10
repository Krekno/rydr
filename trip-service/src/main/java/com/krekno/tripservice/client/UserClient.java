package com.krekno.tripservice.client;

import com.krekno.tripservice.dto.UserSummary;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;

import java.util.UUID;

@FeignClient(
        name = "user-client",
        url = "${user-service.url:http://localhost:8000}"
)
public interface UserClient {

    @GetMapping("/api/internal/users/{id}")
    UserSummary getUser(
            @PathVariable UUID id,
            @RequestHeader("X-Internal-Api-Key") String internalApiKey
    );
}

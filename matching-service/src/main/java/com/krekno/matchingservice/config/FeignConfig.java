package com.krekno.matchingservice.config;

import feign.RequestInterceptor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;

/**
 * Feign configuration referenced only by {@code LocationClient}. It is intentionally not a
 * component-scanned {@code @Configuration}: the internal API key must not be attached to OSRM
 * or any other Feign client.
 */
public class FeignConfig {

    public static final String INTERNAL_API_KEY_HEADER = "X-Internal-Api-Key";

    @Bean
    public RequestInterceptor internalApiKeyInterceptor(@Value("${internal.api-key:}") String apiKey) {
        return template -> {
            if (!apiKey.isBlank()) {
                template.header(INTERNAL_API_KEY_HEADER, apiKey);
            }
        };
    }
}

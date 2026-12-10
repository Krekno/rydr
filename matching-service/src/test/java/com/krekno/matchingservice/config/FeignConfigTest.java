package com.krekno.matchingservice.config;

import feign.RequestInterceptor;
import feign.RequestTemplate;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FeignConfigTest {

    @Test
    void addsInternalKeyHeaderWhenConfigured() {
        RequestInterceptor interceptor = new FeignConfig().internalApiKeyInterceptor("secret");
        RequestTemplate template = new RequestTemplate();

        interceptor.apply(template);

        assertTrue(template.headers().get(FeignConfig.INTERNAL_API_KEY_HEADER).contains("secret"));
    }

    @Test
    void omitsInternalKeyHeaderWhenUnconfigured() {
        RequestInterceptor interceptor = new FeignConfig().internalApiKeyInterceptor(" ");
        RequestTemplate template = new RequestTemplate();

        interceptor.apply(template);

        assertFalse(template.headers().containsKey(FeignConfig.INTERNAL_API_KEY_HEADER));
    }
}

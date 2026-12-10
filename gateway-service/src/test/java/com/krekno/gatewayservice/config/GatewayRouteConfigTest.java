package com.krekno.gatewayservice.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.EnumerablePropertySource;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ClassPathResource;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class GatewayRouteConfigTest {

    private static final String ROUTES = "spring.cloud.gateway.server.webflux.routes";

    private PropertySource<?> applicationProperties() throws IOException {
        List<PropertySource<?>> sources = new YamlPropertySourceLoader()
                .load("application", new ClassPathResource("application.yaml"));
        assertEquals(1, sources.size());
        return sources.getFirst();
    }

    @Test
    void discoveryLocatorIsEnabled() throws IOException {
        assertEquals(Boolean.TRUE, applicationProperties()
                .getProperty("spring.cloud.gateway.server.webflux.discovery.locator.enabled"));
    }

    @Test
    void declaresEveryPublicServiceRoute() throws IOException {
        PropertySource<?> properties = applicationProperties();

        assertRoute(properties, 0, "user-service-auth", "lb://user-service",
                "Path=/api/auth/**, /api/users/**, /api/drivers/**");
        assertRoute(properties, 1, "location-service", "lb://location-service",
                "Path=/api/locations/**");
        assertRoute(properties, 2, "trip-service", "lb://trip-service",
                "Path=/api/trip/**");
        assertRoute(properties, 3, "matching-service", "lb://matching-service",
                "Path=/api/matching/**");
        assertRoute(properties, 4, "rating-service", "lb://rating-service",
                "Path=/api/ratings/**");
        assertRoute(properties, 5, "payment-service", "lb://payment-service",
                "Path=/api/payments/**, /api/buyer/**, /api/card/**");
    }

    @Test
    void routesAdminServicesToTheirOwningService() throws IOException {
        PropertySource<?> properties = applicationProperties();

        assertRoute(properties, 6, "admin-user-service", "lb://user-service",
                "Path=/api/admin/users/**, /api/admin/drivers/**");
        assertRoute(properties, 7, "admin-trip-service", "lb://trip-service",
                "Path=/api/admin/trips/**");
        assertRoute(properties, 8, "admin-payment-service", "lb://payment-service",
                "Path=/api/admin/payments/**");
    }

    @Test
    void proxiesWebSocketToLocationService() throws IOException {
        PropertySource<?> properties = applicationProperties();

        assertRoute(properties, 9, "location-websocket", "lb:ws://location-service", "Path=/ws/**");
    }

    @Test
    void corsAllowsTheConfiguredMethodsWithCredentials() throws IOException {
        PropertySource<?> properties = applicationProperties();

        assertEquals(Boolean.TRUE, properties.getProperty(keyEndingWith(properties, "cors-configurations", "allowCredentials")));
        assertEquals("*", properties.getProperty(keyEndingWith(properties, "cors-configurations", "allowedOriginPatterns[0]")));
        assertNotNull(properties.getProperty(keyEndingWith(properties, "cors-configurations", "allowedMethods[0]")));
    }

    private static String keyEndingWith(PropertySource<?> properties, String segment, String suffix) {
        @SuppressWarnings("unchecked")
        EnumerablePropertySource<?> enumerable = (EnumerablePropertySource<?>) properties;
        return Arrays.stream(enumerable.getPropertyNames())
                .filter(name -> name.contains(segment) && normalize(name).endsWith(normalize(suffix)))
                .findFirst()
                .orElseThrow(() -> new AssertionError("No property containing '" + segment + "' ending with '"
                        + suffix + "' in " + Arrays.toString(enumerable.getPropertyNames())));
    }

    private static String normalize(String value) {
        return value.replace("-", "").replace("_", "").toLowerCase();
    }

    private static void assertRoute(PropertySource<?> properties, int index, String id, String uri, String predicate) {
        String prefix = ROUTES + "[" + index + "].";
        assertEquals(id, properties.getProperty(prefix + "id"));
        assertEquals(uri, properties.getProperty(prefix + "uri"));
        assertEquals(predicate, properties.getProperty(prefix + "predicates[0]"));
    }
}

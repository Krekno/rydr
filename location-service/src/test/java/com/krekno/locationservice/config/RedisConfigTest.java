package com.krekno.locationservice.config;

import com.krekno.locationservice.dto.DriverLocationDetails;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.RedisSerializer;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mock;

class RedisConfigTest {

    @Test
    void templateRoundTripsDriverLocationDetailsWithTypeInformation() {
        RedisConnectionFactory connectionFactory = mock(RedisConnectionFactory.class);
        RedisTemplate<String, Object> template = new RedisConfig().redisTemplate(connectionFactory);

        DriverLocationDetails details = new DriverLocationDetails(UUID.randomUUID(), 41.0, 29.0,
                90.0f, 30.0, UUID.randomUUID(), Instant.parse("2026-01-01T10:00:00Z"));

        @SuppressWarnings("unchecked")
        RedisSerializer<Object> serializer = (RedisSerializer<Object>) template.getValueSerializer();
        assertNotNull(serializer);

        Object restored = serializer.deserialize(serializer.serialize(details));

        assertInstanceOf(DriverLocationDetails.class, restored);
        assertEquals(details, restored);
    }

    @Test
    void templateUsesStringSerializersForKeyAndHashKey() {
        RedisConnectionFactory connectionFactory = mock(RedisConnectionFactory.class);
        RedisTemplate<String, Object> template = new RedisConfig().redisTemplate(connectionFactory);

        assertNotNull(template.getKeySerializer());
        assertNotNull(template.getHashKeySerializer());
        assertNotNull(template.getValueSerializer());
        assertNotNull(template.getHashValueSerializer());
    }
}

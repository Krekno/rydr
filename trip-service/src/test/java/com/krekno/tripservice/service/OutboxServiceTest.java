package com.krekno.tripservice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krekno.tripservice.entity.OutboxEvent;
import com.krekno.tripservice.repository.OutboxEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OutboxServiceTest {

    @Mock OutboxEventRepository outboxRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private OutboxService service;

    @BeforeEach
    void setUp() {
        service = new OutboxService(outboxRepository, objectMapper);
    }

    @Test
    void storesSerializedPendingEvent() throws Exception {
        UUID aggregateId = UUID.randomUUID();
        java.util.Map<String, String> payload = java.util.Map.of("value", "hello");

        service.saveEvent(aggregateId, "TestEvent", "test-topic", payload);

        ArgumentCaptor<OutboxEvent> captor = ArgumentCaptor.forClass(OutboxEvent.class);
        verify(outboxRepository).save(captor.capture());
        OutboxEvent saved = captor.getValue();
        assertNotNull(saved.getId());
        assertEquals(aggregateId, saved.getAggregateId());
        assertEquals("TestEvent", saved.getEventType());
        assertEquals("test-topic", saved.getTopic());
        assertEquals("PENDING", saved.getStatus());
        assertNotNull(saved.getCreatedAt());
        JsonNode json = objectMapper.readTree(saved.getPayload());
        assertEquals("hello", json.get("value").asText());
    }

    @Test
    void wrapsRepositoryFailures() {
        when(outboxRepository.save(any())).thenThrow(new IllegalStateException("db down"));

        assertThrows(RuntimeException.class,
                () -> service.saveEvent(UUID.randomUUID(), "TestEvent", "test-topic", "payload"));
    }
}

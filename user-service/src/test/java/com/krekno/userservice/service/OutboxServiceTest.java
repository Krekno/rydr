package com.krekno.userservice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.krekno.userservice.dto.event.DriverStatusEvent;
import com.krekno.userservice.entity.OutboxEvent;
import com.krekno.userservice.entity.enums.DriverStatus;
import com.krekno.userservice.repository.OutboxEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class OutboxServiceTest {

    @Mock OutboxEventRepository outboxRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private OutboxService service;

    @BeforeEach
    void setUp() {
        service = new OutboxService(outboxRepository);
    }

    @Test
    void saveEventSerializesPayloadAndStoresPendingRow() throws Exception {
        UUID driverId = UUID.randomUUID();
        DriverStatusEvent event = new DriverStatusEvent(UUID.randomUUID(), driverId, null, DriverStatus.AVAILABLE);

        service.saveEvent(driverId, "DriverStatusChanged", "driver-status", event);

        ArgumentCaptor<OutboxEvent> captor = ArgumentCaptor.forClass(OutboxEvent.class);
        verify(outboxRepository).save(captor.capture());
        OutboxEvent saved = captor.getValue();

        assertNotNull(saved.getId());
        assertEquals(driverId, saved.getAggregateId());
        assertEquals("DriverStatusChanged", saved.getEventType());
        assertEquals("driver-status", saved.getTopic());
        assertEquals("PENDING", saved.getStatus());
        assertNotNull(saved.getCreatedAt());

        JsonNode payload = objectMapper.readTree(saved.getPayload());
        assertEquals(driverId.toString(), payload.get("driverId").asText());
        assertEquals("AVAILABLE", payload.get("status").asText());
    }
}

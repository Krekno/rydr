package com.krekno.userservice.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.krekno.userservice.entity.OutboxEvent;
import com.krekno.userservice.repository.OutboxEventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OutboxService {

    private final OutboxEventRepository outboxRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public void saveEvent(UUID aggregateId, String eventType, String topic, Object event) {
        try {
            OutboxEvent outboxEvent = OutboxEvent.builder()
                    .id(UUID.randomUUID())
                    .aggregateId(aggregateId)
                    .eventType(eventType)
                    .topic(topic)
                    .payload(objectMapper.writeValueAsString(event))
                    .createdAt(LocalDateTime.now())
                    .status("PENDING")
                    .build();

            outboxRepository.save(outboxEvent);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to save outbox event", e);
        }
    }
}

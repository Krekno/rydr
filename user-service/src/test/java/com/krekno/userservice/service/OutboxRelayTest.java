package com.krekno.userservice.service;

import com.krekno.userservice.entity.OutboxEvent;
import com.krekno.userservice.repository.OutboxEventRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OutboxRelayTest {

    @Mock OutboxEventRepository outboxRepository;
    @Mock KafkaTemplate<String, String> kafkaTemplate;
    @InjectMocks OutboxRelay relay;

    private OutboxEvent event(String topic, String payload) {
        return OutboxEvent.builder().id(UUID.randomUUID()).aggregateId(UUID.randomUUID()).eventType("Test")
                .topic(topic).payload(payload).createdAt(LocalDateTime.now()).status("PENDING").build();
    }

    @Test
    void publishesPendingEventsAndMarksThemPublished() {
        OutboxEvent event = event("driver-status", "{\"status\":\"AVAILABLE\"}");
        when(outboxRepository.findTop100ByStatusOrderByCreatedAtAsc("PENDING")).thenReturn(List.of(event));
        when(kafkaTemplate.send("driver-status", event.getAggregateId().toString(), event.getPayload()))
                .thenReturn(CompletableFuture.completedFuture(null));

        relay.publishPendingEvents();

        assertEquals("PUBLISHED", event.getStatus());
        assertNotNull(event.getPublishedAt());
        verify(outboxRepository).save(event);
    }

    @Test
    void failedEventStaysPendingAndDoesNotStopTheNextOne() {
        OutboxEvent failing = event("driver-status", "{}");
        OutboxEvent succeeding = event("driver-status", "{}");
        when(outboxRepository.findTop100ByStatusOrderByCreatedAtAsc("PENDING"))
                .thenReturn(List.of(failing, succeeding));
        when(kafkaTemplate.send(eq("driver-status"), eq(failing.getAggregateId().toString()), anyString()))
                .thenReturn(CompletableFuture.failedFuture(new RuntimeException("kafka down")));
        when(kafkaTemplate.send(eq("driver-status"), eq(succeeding.getAggregateId().toString()), anyString()))
                .thenReturn(CompletableFuture.completedFuture(null));

        relay.publishPendingEvents();

        assertEquals("PENDING", failing.getStatus());
        assertEquals("PUBLISHED", succeeding.getStatus());
        verify(outboxRepository, never()).save(failing);
        verify(outboxRepository).save(succeeding);
    }

    @Test
    void emptyOutboxDoesNothing() {
        when(outboxRepository.findTop100ByStatusOrderByCreatedAtAsc("PENDING")).thenReturn(List.of());

        relay.publishPendingEvents();

        verifyNoInteractions(kafkaTemplate);
        verify(outboxRepository, never()).save(any());
    }
}

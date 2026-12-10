package com.krekno.ratingservice.service;

import com.krekno.ratingservice.dto.event.RatingChangedEvent;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;

import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RatingEventPublisherTest {

    @Mock KafkaTemplate<String, RatingChangedEvent> kafkaTemplate;

    @Test
    void publishesAggregateEventToRatingTopic() {
        RatingEventPublisher publisher = new RatingEventPublisher(kafkaTemplate);
        UUID driverId = UUID.randomUUID();
        RatingChangedEvent event = new RatingChangedEvent(UUID.randomUUID(), driverId, 4.5, 10);
        when(kafkaTemplate.send(eq("rating-changed"), eq(driverId.toString()), eq(event)))
                .thenReturn(CompletableFuture.completedFuture(null));

        publisher.onRatingChanged(event);

        verify(kafkaTemplate).send(eq("rating-changed"), eq(driverId.toString()), eq(event));
    }

    @Test
    void publishFailureDoesNotThrow() {
        RatingEventPublisher publisher = new RatingEventPublisher(kafkaTemplate);
        UUID driverId = UUID.randomUUID();
        RatingChangedEvent event = new RatingChangedEvent(UUID.randomUUID(), driverId, 4.0, 1);
        when(kafkaTemplate.send(eq("rating-changed"), eq(driverId.toString()), eq(event)))
                .thenReturn(CompletableFuture.failedFuture(new RuntimeException("kafka down")));

        assertDoesNotThrow(() -> publisher.onRatingChanged(event));
    }
}

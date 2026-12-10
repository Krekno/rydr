package com.krekno.ratingservice.service;

import com.krekno.ratingservice.dto.event.RatingChangedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.concurrent.TimeUnit;

@Slf4j
@Component
@RequiredArgsConstructor
public class RatingEventPublisher {

    private final KafkaTemplate<String, RatingChangedEvent> kafkaTemplate;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onRatingChanged(RatingChangedEvent event) {
        try {
            kafkaTemplate.send("rating-changed", event.driverId().toString(), event)
                    .get(10, TimeUnit.SECONDS);
        } catch (Exception e) {
            log.error("Failed to publish rating change for driver {}", event.driverId(), e);
        }
    }
}

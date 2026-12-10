package com.krekno.matchingservice.dto.event;

import java.util.List;
import java.util.UUID;

public record TripCandidatesEvent(UUID tripId, List<Candidate> candidates) {
    public record Candidate(UUID driverId, Double duration) {}
}

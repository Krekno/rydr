package com.krekno.ratingservice.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

import java.util.UUID;

@ResponseStatus(HttpStatus.NOT_FOUND)
public class RatingNotFoundException extends RuntimeException {

    public RatingNotFoundException(UUID ratingId) {
        super("Rating not found: " + ratingId);
    }
}

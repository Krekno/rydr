package com.krekno.locationservice.client;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.UUID;

@Slf4j
@Component
public class TripAccessClient {

    private final RestClient restClient;

    public TripAccessClient(
            @Value("${trip-service.url:http://localhost:8002}") String baseUrl) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(2000);
        requestFactory.setReadTimeout(2000);

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
    }

    /**
     * Uses the caller's own access token so trip-service applies its normal
     * customer/driver ownership rules. Any failure fails closed.
     */
    public boolean canAccess(UUID tripId, String accessToken) {
        try {
            restClient.get()
                    .uri("/api/trip/{id}", tripId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (HttpClientErrorException ex) {
            log.debug("Trip {} subscription denied with status {}", tripId, ex.getStatusCode());
            return false;
        } catch (RestClientException ex) {
            log.warn("Trip {} ownership check failed: {}", tripId, ex.getMessage());
            return false;
        }
    }
}

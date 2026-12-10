package com.krekno.locationservice.config;

import com.krekno.locationservice.client.TripAccessClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Component
@RequiredArgsConstructor
public class WebSocketAuthChannelInterceptor implements ChannelInterceptor {
    private static final String TRIP_TOPIC_PREFIX = "/topic/trips/";
    private static final Duration TRIP_ACCESS_TTL = Duration.ofSeconds(30);

    private final JwtDecoder jwtDecoder;
    private final TripAccessClient tripAccessClient;
    private final Map<String, CachedTripAccess> tripAccessCache = new ConcurrentHashMap<>();

    private record CachedTripAccess(Instant expiresAt) {
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null) return message;

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            String authorization = firstNativeHeader(accessor, "Authorization");
            if (authorization != null) authorization = authorization.trim();
            if (authorization == null || !authorization.startsWith("Bearer ")) {
                log.debug("STOMP CONNECT rejected; native header keys={}",
                        accessor.toNativeHeaderMap() == null ? "null" : accessor.toNativeHeaderMap().keySet());
                throw new IllegalArgumentException("Bearer token is required for WebSocket connection");
            }
            Jwt jwt = jwtDecoder.decode(authorization.substring(7).trim());
            accessor.setUser(new JwtAuthenticationToken(jwt));
        }

        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            authorizeSubscription(accessor);
        }
        return message;
    }

    private void authorizeSubscription(StompHeaderAccessor accessor) {
        if (!(accessor.getUser() instanceof Authentication user)) {
            throw new IllegalArgumentException("Authenticated session is required");
        }

        String destination = accessor.getDestination();
        if (destination == null) return;

        if (destination.startsWith(TRIP_TOPIC_PREFIX)) {
            authorizeTripSubscription(accessor, user, destination);
            return;
        }

        if (destination.contains("offers")) {
            if (!"/user/queue/offers".equals(destination) || !hasScope(user, "ROLE_DRIVER"))
                throw new IllegalArgumentException("Subscribe to offers through /user/queue/offers as a driver");
            return;
        }

        if (destination.startsWith("/topic/drivers/")) {
            String driverId = destination.substring("/topic/drivers/".length());
            if (!hasScope(user, "ROLE_DRIVER") || !user.getName().equals(driverId))
                throw new IllegalArgumentException("Drivers may only subscribe to their own location topic");
        }
    }

    private void authorizeTripSubscription(StompHeaderAccessor accessor,
                                           Authentication user,
                                           String destination) {
        if (!(user instanceof JwtAuthenticationToken jwtAuthentication)) {
            throw new IllegalArgumentException("Authenticated token is required");
        }

        String rest = destination.substring(TRIP_TOPIC_PREFIX.length());
        int separator = rest.indexOf('/');
        String tripIdPart = separator >= 0 ? rest.substring(0, separator) : rest;

        UUID tripId;
        try {
            tripId = UUID.fromString(tripIdPart);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid trip id in subscription destination");
        }

        String sessionId = accessor.getSessionId() == null
                ? "user:" + user.getName()
                : accessor.getSessionId();
        String cacheKey = sessionId + ":" + tripId;
        Instant now = Instant.now();

        if (tripAccessCache.size() > 500) {
            tripAccessCache.entrySet().removeIf(entry -> entry.getValue().expiresAt().isBefore(now));
        }

        CachedTripAccess cached = tripAccessCache.get(cacheKey);
        if (cached != null && cached.expiresAt().isAfter(now)) {
            return;
        }

        boolean allowed = tripAccessClient.canAccess(
                tripId,
                jwtAuthentication.getToken().getTokenValue()
        );

        if (!allowed) {
            throw new IllegalArgumentException("Not authorized to subscribe to this trip");
        }

        // Only cache successful checks: a driver may be assigned between attempts.
        tripAccessCache.put(cacheKey, new CachedTripAccess(now.plus(TRIP_ACCESS_TTL)));
    }

    private static String firstNativeHeader(StompHeaderAccessor accessor, String name) {
        Map<String, List<String>> headers = accessor.toNativeHeaderMap();
        if (headers == null) return null;
        for (Map.Entry<String, List<String>> entry : headers.entrySet()) {
            if (entry.getKey().equalsIgnoreCase(name)
                    && entry.getValue() != null && !entry.getValue().isEmpty()) {
                return entry.getValue().getFirst();
            }
        }
        return null;
    }

    private static boolean hasScope(Authentication authentication, String scope) {
        if (!(authentication instanceof JwtAuthenticationToken jwtAuthentication)) return false;
        String scopes = jwtAuthentication.getToken().getClaimAsString("scope");
        return scopes != null && List.of(scopes.split("\\s+")).contains(scope);
    }
}

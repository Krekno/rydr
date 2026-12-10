package com.krekno.locationservice.config;

import com.krekno.locationservice.client.TripAccessClient;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class WebSocketAuthChannelInterceptorTest {
    private final JwtDecoder jwtDecoder = mock(JwtDecoder.class);
    private final TripAccessClient tripAccessClient = mock(TripAccessClient.class);
    private final WebSocketAuthChannelInterceptor interceptor =
            new WebSocketAuthChannelInterceptor(jwtDecoder, tripAccessClient);

    @Test
    void connectAuthenticatesDriverFromBearerToken() {
        UUID userId = UUID.randomUUID();
        Jwt jwt = driverJwt(userId);
        when(jwtDecoder.decode("access-token")).thenReturn(jwt);
        Message<byte[]> message = message(StompCommand.CONNECT, null, "Bearer access-token", null);

        Message<?> result = interceptor.preSend(message, null);

        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(result);
        assertInstanceOf(JwtAuthenticationToken.class, accessor.getUser());
        assertEquals(userId.toString(), accessor.getUser().getName());
    }

    @Test
    void connectRejectsMissingBearerToken() {
        Message<byte[]> message = message(StompCommand.CONNECT, null, null, null);

        assertThrows(IllegalArgumentException.class, () -> interceptor.preSend(message, null));
        verifyNoInteractions(jwtDecoder);
    }

    @Test
    void connectAllowsCustomerTokenSoRidersCanTrackTheirTrip() {
        UUID userId = UUID.randomUUID();
        Jwt jwt = Jwt.withTokenValue("access-token").header("alg", "none")
                .subject(userId.toString()).claim("scope", "ROLE_USER").build();
        when(jwtDecoder.decode("access-token")).thenReturn(jwt);
        Message<byte[]> message = message(StompCommand.CONNECT, null, "Bearer access-token", null);

        Message<?> result = interceptor.preSend(message, null);

        assertEquals(userId.toString(), StompHeaderAccessor.wrap(result).getUser().getName());
    }

    @Test
    void subscribeAllowsCustomerToTrackAuthenticatedTrip() {
        JwtAuthenticationToken user = new JwtAuthenticationToken(
                Jwt.withTokenValue("access-token").header("alg", "none")
                        .subject(UUID.randomUUID().toString()).claim("scope", "ROLE_USER").build());
        UUID tripId = UUID.randomUUID();
        when(tripAccessClient.canAccess(tripId, "access-token")).thenReturn(true);
        Message<byte[]> message = message(StompCommand.SUBSCRIBE,
                "/topic/trips/" + tripId + "/driver-location", null, user);

        assertSame(message, interceptor.preSend(message, null));
        verify(tripAccessClient).canAccess(tripId, "access-token");
    }

    @Test
    void subscribeRejectsTripTopicWhenOwnershipCheckFails() {
        JwtAuthenticationToken user = new JwtAuthenticationToken(
                Jwt.withTokenValue("access-token").header("alg", "none")
                        .subject(UUID.randomUUID().toString()).claim("scope", "ROLE_USER").build());
        UUID tripId = UUID.randomUUID();
        when(tripAccessClient.canAccess(tripId, "access-token")).thenReturn(false);
        Message<byte[]> message = message(StompCommand.SUBSCRIBE,
                "/topic/trips/" + tripId + "/driver-location", null, user);

        assertThrows(IllegalArgumentException.class, () -> interceptor.preSend(message, null));
    }

    @Test
    void subscribeCachesTripOwnershipDecisionPerSession() {
        JwtAuthenticationToken user = new JwtAuthenticationToken(
                Jwt.withTokenValue("access-token").header("alg", "none")
                        .subject(UUID.randomUUID().toString()).claim("scope", "ROLE_USER").build());
        UUID tripId = UUID.randomUUID();
        when(tripAccessClient.canAccess(tripId, "access-token")).thenReturn(true);
        Message<byte[]> message = message(StompCommand.SUBSCRIBE,
                "/topic/trips/" + tripId + "/driver-location", null, user);

        assertSame(message, interceptor.preSend(message, null));
        assertSame(message, interceptor.preSend(message, null));

        verify(tripAccessClient, times(1)).canAccess(tripId, "access-token");
    }

    @Test
    void subscribeRejectsTripTopicWithInvalidId() {
        JwtAuthenticationToken user = new JwtAuthenticationToken(
                Jwt.withTokenValue("access-token").header("alg", "none")
                        .subject(UUID.randomUUID().toString()).claim("scope", "ROLE_USER").build());
        Message<byte[]> message = message(StompCommand.SUBSCRIBE,
                "/topic/trips/not-a-uuid/driver-location", null, user);

        assertThrows(IllegalArgumentException.class, () -> interceptor.preSend(message, null));
        verify(tripAccessClient, never()).canAccess(any(), any());
    }

    @Test
    void subscribeAllowsDriverOwnLocationTopicButRejectsAnotherDriversTopic() {
        UUID driverId = UUID.randomUUID();
        JwtAuthenticationToken user = new JwtAuthenticationToken(driverJwt(driverId));

        Message<byte[]> own = message(StompCommand.SUBSCRIBE, "/topic/drivers/" + driverId, null, user);
        assertSame(own, interceptor.preSend(own, null));

        Message<byte[]> other = message(StompCommand.SUBSCRIBE,
                "/topic/drivers/" + UUID.randomUUID(), null, user);
        assertThrows(IllegalArgumentException.class, () -> interceptor.preSend(other, null));
    }

    @Test
    void subscribeRejectsOffersForCustomerToken() {
        JwtAuthenticationToken user = new JwtAuthenticationToken(
                Jwt.withTokenValue("access-token").header("alg", "none")
                        .subject(UUID.randomUUID().toString()).claim("scope", "ROLE_USER").build());
        Message<byte[]> message = message(StompCommand.SUBSCRIBE, "/user/queue/offers", null, user);

        assertThrows(IllegalArgumentException.class, () -> interceptor.preSend(message, null));
    }

    @Test
    void subscribeAllowsPrivateOfferQueueForAuthenticatedSession() {
        JwtAuthenticationToken user = new JwtAuthenticationToken(driverJwt(UUID.randomUUID()));
        Message<byte[]> message = message(StompCommand.SUBSCRIBE, "/user/queue/offers", null, user);

        assertSame(message, interceptor.preSend(message, null));
    }

    @Test
    void subscribeRejectsOfferQueueWithoutAuthenticatedPrincipal() {
        Message<byte[]> message = message(StompCommand.SUBSCRIBE, "/user/queue/offers", null, null);

        assertThrows(IllegalArgumentException.class, () -> interceptor.preSend(message, null));
    }

    @Test
    void connectRejectsInvalidToken() {
        when(jwtDecoder.decode("bad-token")).thenThrow(new org.springframework.security.oauth2.jwt.JwtException("invalid token"));
        Message<byte[]> message = message(StompCommand.CONNECT, null, "Bearer bad-token", null);

        assertThrows(org.springframework.security.oauth2.jwt.JwtException.class,
                () -> interceptor.preSend(message, null));
    }

    @Test
    void nonConnectFramePassesThroughUnchanged() {
        Message<byte[]> message = message(StompCommand.SEND, "/app/location.ping", null, null);

        assertSame(message, interceptor.preSend(message, null));
        verifyNoInteractions(jwtDecoder);
    }

    @Test
    void subscribeRejectsAnotherDriversOfferDestination() {
        JwtAuthenticationToken user = new JwtAuthenticationToken(driverJwt(UUID.randomUUID()));
        Message<byte[]> message = message(StompCommand.SUBSCRIBE,
                "/user/another-driver/queue/offers", null, user);

        assertThrows(IllegalArgumentException.class, () -> interceptor.preSend(message, null));
    }

    private static Jwt driverJwt(UUID userId) {
        return Jwt.withTokenValue("access-token").header("alg", "none")
                .subject(userId.toString()).claim("scope", "ROLE_DRIVER").build();
    }

    private static Message<byte[]> message(StompCommand command, String destination,
                                           String authorization, JwtAuthenticationToken principal) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(command);
        accessor.setDestination(destination);
        accessor.setSessionId("session-1");
        if (authorization != null) accessor.addNativeHeader("Authorization", authorization);
        if (principal != null) accessor.setUser(principal);
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }
}

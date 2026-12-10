package com.krekno.locationservice.config;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import jakarta.servlet.FilterChain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class InternalApiKeyFilterTest {

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void validKeyAuthenticatesAsInternalService() throws Exception {
        var filter = new InternalApiKeyFilter("secret");
        var request = new MockHttpServletRequest("GET", "/api/locations/drivers/nearby");
        request.addHeader(InternalApiKeyFilter.HEADER, "secret");
        var response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        var authentication = SecurityContextHolder.getContext().getAuthentication();
        assertEquals("ROLE_INTERNAL", authentication.getAuthorities().iterator().next().getAuthority());
        verify(chain).doFilter(request, response);
    }

    @Test
    void missingOrWrongKeyDoesNotAuthenticate() throws Exception {
        var filter = new InternalApiKeyFilter("secret");
        var request = new MockHttpServletRequest("GET", "/api/locations/drivers/nearby");
        request.addHeader(InternalApiKeyFilter.HEADER, "wrong");
        var response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verify(chain).doFilter(request, response);
    }

    @Test
    void blankConfigurationDisablesInternalAuthentication() throws Exception {
        var filter = new InternalApiKeyFilter("");
        var request = new MockHttpServletRequest("GET", "/api/locations/drivers/nearby");
        request.addHeader(InternalApiKeyFilter.HEADER, "");
        var response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, response, chain);

        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verify(chain).doFilter(request, response);
    }
}

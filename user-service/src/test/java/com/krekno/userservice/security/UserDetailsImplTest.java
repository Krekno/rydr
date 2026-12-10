package com.krekno.userservice.security;

import com.krekno.userservice.entity.User;
import com.krekno.userservice.entity.enums.Role;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UserDetailsImplTest {

    @Test
    void mapsUserFieldsToUserDetails() {
        UUID id = UUID.randomUUID();
        User user = User.builder().id(id).password("hash").role(Role.ROLE_ADMIN).build();

        UserDetailsImpl details = new UserDetailsImpl(user);

        assertEquals(id.toString(), details.getUsername());
        assertEquals("hash", details.getPassword());
        assertEquals("ROLE_ADMIN", details.getAuthorities().iterator().next().getAuthority());
        assertTrue(details.isAccountNonExpired());
        assertTrue(details.isAccountNonLocked());
        assertTrue(details.isCredentialsNonExpired());
        assertTrue(details.isEnabled());
    }
}

package com.krekno.userservice.security;

import com.krekno.userservice.entity.User;
import com.krekno.userservice.entity.enums.Role;
import com.krekno.userservice.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserDetailsServiceImplTest {

    @Mock UserRepository userRepository;
    @InjectMocks UserDetailsServiceImpl service;

    @Test
    void loadsUserByUuidUsername() {
        UUID id = UUID.randomUUID();
        User user = User.builder().id(id).email("ada@example.com").password("hash").role(Role.ROLE_DRIVER).build();
        when(userRepository.findUserById(id)).thenReturn(Optional.of(user));

        UserDetails details = service.loadUserByUsername(id.toString());

        assertEquals(id.toString(), details.getUsername());
        assertEquals("hash", details.getPassword());
        assertEquals("ROLE_DRIVER", details.getAuthorities().iterator().next().getAuthority());
    }

    @Test
    void missingUserRaisesUsernameNotFound() {
        UUID id = UUID.randomUUID();
        when(userRepository.findUserById(id)).thenReturn(Optional.empty());

        assertThrows(UsernameNotFoundException.class, () -> service.loadUserByUsername(id.toString()));
    }

    @Test
    void nonUuidUsernameRaisesIllegalArgument() {
        assertThrows(IllegalArgumentException.class, () -> service.loadUserByUsername("not-a-uuid"));
    }
}

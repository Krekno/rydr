package com.krekno.userservice.entity;

import com.krekno.userservice.entity.enums.Role;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "first_name", nullable = false)
    @NotBlank(message = "first name can't be empty")
    private String firstName;

    @Column(name = "last_name", nullable = false)
    @NotBlank(message = "surname can't be empty")
    private String lastName;

    @Column(name = "email", nullable = false, unique = true)
    @NotBlank(message = "email can't be empty")
    private String email;

    @Column(name = "password", nullable = false)
    @NotBlank(message = "password can't be empty")
    private String password;

    @Column(name = "country_code", nullable = false, length = 5,
            columnDefinition = "varchar(5) not null default '+90'")
    @NotBlank(message = "country code can't be empty")
    private String countryCode;

    @Column(name = "phone_number", nullable = false, unique = true)
    @NotBlank(message = "phone can't be empty")
    private String phoneNumber;

    @Column(name = "role", nullable = false)
    @Enumerated(EnumType.STRING)
    private Role role;

    @Column(name = "created_at", nullable = false, updatable = false)
    @CreationTimestamp
    private Instant createdAt;

}

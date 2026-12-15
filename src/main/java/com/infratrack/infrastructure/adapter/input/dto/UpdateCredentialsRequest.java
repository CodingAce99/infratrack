package com.infratrack.infrastructure.adapter.input.dto;

import jakarta.validation.constraints.NotBlank;

public record UpdateCredentialsRequest(
        @NotBlank(message = "Username is required")
        String username,

        @NotBlank(message = "Password is required")
        String password
) {
    // Spring logs bodies with toString() at DEBUG level: keep the secret out of it.
    @Override
    public String toString() {
        return "UpdateCredentialsRequest{username='" + username + "', password='[PROTECTED]'}";
    }
}

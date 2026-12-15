package com.infratrack.infrastructure.adapter.input.dto;

public record LoginResponse(
        String token,
        String type,
        String username,
        String role
) {
    // Spring logs bodies with toString() at DEBUG level: keep the secret out of it.
    @Override
    public String toString() {
        return "LoginResponse{token='[PROTECTED]', type='" + type + "', username='" + username
                + "', role='" + role + "'}";
    }
}

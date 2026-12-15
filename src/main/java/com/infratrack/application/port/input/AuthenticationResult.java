package com.infratrack.application.port.input;

public record AuthenticationResult(String token, String username, String role) {
    @Override
    public String toString() {
        return "AuthenticationResult{token='[PROTECTED]', username='" + username + "', role='" + role + "'}";
    }
}

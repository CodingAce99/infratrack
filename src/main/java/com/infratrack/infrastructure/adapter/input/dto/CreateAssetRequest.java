package com.infratrack.infrastructure.adapter.input.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateAssetRequest(

        @NotBlank(message = "Name is required")
        String name,

        @NotBlank(message = "Type is required")
        @Pattern(
                regexp = "SERVER|ROUTER|IOT_DEVICE",
                message = "Type must be SERVER, ROUTER or IOT_DEVICE"
        )
        String type,

        @NotBlank(message = "IP address is required")
        @Size(max = HostFormat.MAX_LENGTH, message = HostFormat.LENGTH_MESSAGE)
        @Pattern(regexp = HostFormat.REGEX, message = HostFormat.MESSAGE)
        String ipAddress,

        @NotBlank(message = "Username is required")
        String username,

        @NotBlank(message = "Password is required")
        String password
) {
    // Spring logs bodies with toString() at DEBUG level: keep the secret out of it.
    @Override
    public String toString() {
        return "CreateAssetRequest{name='" + name + "', type='" + type + "', ipAddress='" + ipAddress
                + "', username='" + username + "', password='[PROTECTED]'}";
    }
}

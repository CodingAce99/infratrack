package com.infratrack.infrastructure.adapter.input.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateIpAddressRequest(
        @NotBlank(message = "IP address is required")
        @Size(max = HostFormat.MAX_LENGTH, message = HostFormat.LENGTH_MESSAGE)
        @Pattern(regexp = HostFormat.REGEX, message = HostFormat.MESSAGE)
        String ipAddress
) {
}

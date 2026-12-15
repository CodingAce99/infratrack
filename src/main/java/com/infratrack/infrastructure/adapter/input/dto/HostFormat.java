package com.infratrack.infrastructure.adapter.input.dto;

/**
 * Accepted addresses for new or edited assets: IPv4 or a hostname.
 *
 * Stricter than the domain IpAddress on purpose: digits and dots must form a real IPv4,
 * so 999.999.999.999 is not taken for a hostname. The rule applies to input only, so
 * assets stored before it existed can still be read.
 */
final class HostFormat {

    private static final String OCTET = "(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
    private static final String LABEL = "[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?";

    // The first lookahead discards very long values before the repeated group, which would
    // overflow the stack: @Pattern runs even when @Size has already failed.
    static final String REGEX = "^(?=.{1,255}$)((" + OCTET + "\\.){3}" + OCTET
            + "|(?![0-9.]+$)" + LABEL + "(\\." + LABEL + ")*)$";
    static final String MESSAGE = "Invalid IP address or hostname format";

    static final int MAX_LENGTH = 45; // assets.ip_address column
    static final String LENGTH_MESSAGE = "IP address or hostname must be at most 45 characters";

    private HostFormat() {}
}

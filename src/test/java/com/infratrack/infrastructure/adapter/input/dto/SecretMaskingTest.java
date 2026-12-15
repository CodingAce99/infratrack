package com.infratrack.infrastructure.adapter.input.dto;

import com.infratrack.application.port.input.AuthenticationResult;
import com.infratrack.application.port.input.LoginCommand;
import com.infratrack.domain.model.Credentials;
import com.infratrack.domain.model.EncodedPassword;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Spring logs request and response bodies through toString() at DEBUG level, so a
 * record with a secret component leaks it unless toString() is overridden.
 */
@DisplayName("Secrets never appear in toString()")
class SecretMaskingTest {

    private static final String SECRET = "s3cr3t-value";

    static Stream<Object> typesCarryingSecrets() {
        return Stream.of(
                new CreateAssetRequest("web-01", "SERVER", "10.0.0.1", "sshuser", SECRET),
                new UpdateCredentialsRequest("sshuser", SECRET),
                new LoginRequest("admin", SECRET),
                new LoginResponse(SECRET, "Bearer", "admin", "ADMIN"),
                new LoginCommand("admin", SECRET),
                new AuthenticationResult(SECRET, "admin", "ADMIN"),
                Credentials.of("sshuser", SECRET),
                new EncodedPassword(SECRET));
    }

    @ParameterizedTest
    @MethodSource("typesCarryingSecrets")
    void masksSecret(Object value) {
        assertThat(value.toString()).doesNotContain(SECRET);
    }
}

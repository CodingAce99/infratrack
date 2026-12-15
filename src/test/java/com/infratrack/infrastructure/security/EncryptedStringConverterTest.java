package com.infratrack.infrastructure.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DisplayName("EncryptedStringConverter")
class EncryptedStringConverterTest {

    private static String key(int bytes, int fill) {
        byte[] raw = new byte[bytes];
        java.util.Arrays.fill(raw, (byte) fill);
        return Base64.getEncoder().encodeToString(raw);
    }

    private final EncryptedStringConverter converter = new EncryptedStringConverter(key(32, 1));

    @Test
    @DisplayName("restores the original value, including non-ASCII characters")
    void roundTrip() {
        String stored = converter.convertToDatabaseColumn("contraseña-€");

        assertThat(stored).doesNotContain("contraseña");
        assertThat(converter.convertToEntityAttribute(stored)).isEqualTo("contraseña-€");
    }

    @Test
    @DisplayName("uses a new IV each time, so equal passwords are stored differently")
    void randomIv() {
        assertThat(converter.convertToDatabaseColumn("same"))
                .isNotEqualTo(converter.convertToDatabaseColumn("same"));
    }

    @Test
    @DisplayName("rejects data that was modified or encrypted with another key")
    void detectsTamperingAndWrongKey() {
        byte[] stored = Base64.getDecoder().decode(converter.convertToDatabaseColumn("secret"));
        stored[stored.length - 1] ^= 1;
        String tampered = Base64.getEncoder().encodeToString(stored);

        assertThatThrownBy(() -> converter.convertToEntityAttribute(tampered)).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> new EncryptedStringConverter(key(32, 2))
                .convertToEntityAttribute(converter.convertToDatabaseColumn("secret")))
                .isInstanceOf(RuntimeException.class);
    }

    @ParameterizedTest
    @ValueSource(ints = {10, 16, 24, 31, 33})
    @DisplayName("stops startup when the key is not 32 bytes, because it would not be AES-256")
    void rejectsWrongKeyLength(int bytes) {
        assertThatThrownBy(() -> new EncryptedStringConverter(key(bytes, 1)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("INFRATRACK_ENCRYPTION_KEY");
    }

    @Test
    @DisplayName("explains a key that is not Base64 without printing it")
    void rejectsInvalidBase64() {
        assertThatThrownBy(() -> new EncryptedStringConverter("not base64!"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("INFRATRACK_ENCRYPTION_KEY")
                .hasMessageNotContaining("not base64!");
    }
}

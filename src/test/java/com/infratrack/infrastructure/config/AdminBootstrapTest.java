package com.infratrack.infrastructure.config;

import com.infratrack.application.port.output.UserRepository;
import com.infratrack.infrastructure.adapter.output.BCryptPasswordEncoderAdapter;
import com.infratrack.infrastructure.persistence.SpringDataUserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@DisplayName("AdminBootstrap")
class AdminBootstrapTest {

    private final SpringDataUserRepository storedUsers = mock(SpringDataUserRepository.class);
    private final UserRepository userRepository = mock(UserRepository.class);

    private AdminBootstrap bootstrap(String password) {
        return new AdminBootstrap(storedUsers, userRepository, new BCryptPasswordEncoderAdapter(), "admin", password);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "            ", "11-letters-"})
    @DisplayName("stops startup when there are no users and the password is missing or short")
    void rejectsWeakPassword(String password) {
        assertThatThrownBy(() -> bootstrap(password).run(null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("INFRATRACK_ADMIN_PASSWORD");
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("rejects passwords over the 72 bytes BCrypt supports, counting bytes and not characters")
    void rejectsTooLongPassword() {
        for (String password : new String[]{"a".repeat(73), "ñ".repeat(37)}) {
            assertThatThrownBy(() -> bootstrap(password).run(null))
                    .isInstanceOf(IllegalStateException.class);
        }
        verify(userRepository, never()).save(any());
    }

    @ParameterizedTest
    @ValueSource(ints = {12, 72})
    @DisplayName("accepts the shortest and longest valid passwords")
    void acceptsBoundaryLengths(int length) {
        bootstrap("a".repeat(length)).run(null);

        verify(userRepository).save(any());
    }

    @Test
    @DisplayName("never changes existing users, so the password can be removed after the first start")
    void leavesExistingUsersAlone() {
        when(storedUsers.count()).thenReturn(1L);

        assertThatCode(() -> bootstrap("").run(null)).doesNotThrowAnyException();
        verify(userRepository, never()).save(any());
    }
}

package com.infratrack.infrastructure.persistence;

import com.infratrack.domain.model.EncodedPassword;
import com.infratrack.domain.model.User;
import com.infratrack.domain.model.UserRole;
import com.infratrack.domain.model.Username;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("UserMapper")
class UserMapperTest {

    @Test
    @DisplayName("persists the real password hash, not its masked toString()")
    void keepsPasswordHash() {
        User user = User.create(new Username("admin"), new EncodedPassword("$2a$10$hash"), UserRole.ADMIN);

        User restored = UserMapper.fromJpaEntity(UserMapper.toJpaEntity(user));

        assertThat(restored.getPassword().getValue()).isEqualTo("$2a$10$hash");
    }
}

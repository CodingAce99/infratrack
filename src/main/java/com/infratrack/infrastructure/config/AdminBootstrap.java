package com.infratrack.infrastructure.config;

import com.infratrack.application.port.output.PasswordEncoder;
import com.infratrack.application.port.output.UserRepository;
import com.infratrack.domain.model.User;
import com.infratrack.domain.model.UserRole;
import com.infratrack.domain.model.Username;
import com.infratrack.infrastructure.persistence.SpringDataUserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;

import java.nio.charset.StandardCharsets;

/**
 * Creates the first administrator in prod, where no default users exist.
 * Only acts on an empty users table: it never resets an existing password.
 */
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private static final int MIN_LENGTH = 12;
    private static final int BCRYPT_MAX_BYTES = 72;

    private final SpringDataUserRepository storedUsers;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String username;
    private final String password;

    public AdminBootstrap(SpringDataUserRepository storedUsers, UserRepository userRepository,
                          PasswordEncoder passwordEncoder, String username, String password) {
        this.storedUsers = storedUsers;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.username = username;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (storedUsers.count() > 0) {
            return;
        }
        // Failing here stops the application: better than running with no way to log in.
        if (password.isBlank() || password.length() < MIN_LENGTH
                || password.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw new IllegalStateException("There are no users yet. Set INFRATRACK_ADMIN_PASSWORD ("
                    + MIN_LENGTH + " characters minimum, " + BCRYPT_MAX_BYTES
                    + " bytes maximum) to create the administrator.");
        }
        userRepository.save(User.create(new Username(username), passwordEncoder.encode(password), UserRole.ADMIN));
        log.info("Administrator '{}' created", username);
    }
}

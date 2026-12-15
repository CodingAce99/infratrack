package com.infratrack.infrastructure.config;

import com.infratrack.application.port.output.PasswordEncoder;
import com.infratrack.domain.model.UserRole;
import com.infratrack.infrastructure.persistence.SpringDataAssetRepository;
import com.infratrack.infrastructure.persistence.SpringDataUserRepository;
import com.infratrack.infrastructure.persistence.UserMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("Users and data in prod (empty database)")
@SpringBootTest(properties = {
        "infratrack.admin.password=" + ProdAdminBootstrapTest.ADMIN_PASSWORD,
        "infratrack.encryption.key=yt1+CDm1+7KdsybbxWrFcunLl8hnMTROPrEdi2daEuc=",
        "infratrack.jwt.secret=test-only-secret-with-more-than-32-bytes",
        "spring.datasource.password=unused",
        "logging.file.name=target/prod-test.log"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
@ActiveProfiles("prod")
class ProdAdminBootstrapTest {

    static final String ADMIN_PASSWORD = "prod-only-password";

    @Autowired
    private SpringDataUserRepository users;

    @Autowired
    private SpringDataAssetRepository assets;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    @DisplayName("creates one administrator from configuration, no demo users and no sample assets")
    void createsOnlyTheConfiguredAdmin() {
        assertThat(users.findAll()).singleElement().satisfies(entity -> {
            var admin = UserMapper.fromJpaEntity(entity);
            assertThat(admin.getUsername().getValue()).isEqualTo("admin");
            assertThat(admin.getUserRole()).isEqualTo(UserRole.ADMIN);
            assertThat(passwordEncoder.matches(ADMIN_PASSWORD, admin.getPassword())).isTrue();
            assertThat(passwordEncoder.matches("admin123", admin.getPassword())).isFalse();
        });
        assertThat(assets.count()).isZero();
    }
}

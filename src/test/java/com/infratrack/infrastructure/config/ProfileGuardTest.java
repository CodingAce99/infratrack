package com.infratrack.infrastructure.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("ProfileGuard")
class ProfileGuardTest {

    private ApplicationContextRunner withProfiles(String profiles) {
        return new ApplicationContextRunner()
                .withInitializer(context -> context.getEnvironment().setActiveProfiles(profiles.split(",")))
                .withUserConfiguration(ProfileGuard.class);
    }

    @ParameterizedTest
    @ValueSource(strings = {"prod,demo", "demo,prod", "prod,dev"})
    @DisplayName("stops startup when prod is mixed with demo or dev")
    void rejectsMixedProfiles(String profiles) {
        withProfiles(profiles).run(context -> assertThat(context).hasFailed());
    }

    @ParameterizedTest
    @ValueSource(strings = {"prod", "demo", "dev"})
    @DisplayName("allows each profile on its own")
    void allowsSingleProfiles(String profile) {
        withProfiles(profile).run(context -> assertThat(context).hasNotFailed());
    }
}

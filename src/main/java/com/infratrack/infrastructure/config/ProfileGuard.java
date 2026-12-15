package com.infratrack.infrastructure.config;

import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/**
 * Stops startup when prod is combined with another profile: demo would add users with
 * public passwords, and dev would disable authentication.
 */
@Configuration
@Profile("prod & (demo | dev)")
public class ProfileGuard {

    // A BeanFactoryPostProcessor runs before Flyway, so the database is never touched.
    @Bean
    static BeanFactoryPostProcessor rejectMixedProfiles() {
        return beanFactory -> {
            throw new IllegalStateException("The prod profile cannot be combined with demo or dev");
        };
    }
}

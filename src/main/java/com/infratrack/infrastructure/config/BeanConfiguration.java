package com.infratrack.infrastructure.config;

import com.infratrack.application.port.input.ActivityLogUseCase;
import com.infratrack.application.port.input.AuthenticateUserUseCase;
import com.infratrack.application.port.input.ManageAssetUseCase;
import com.infratrack.application.port.input.MonitorAssetUseCase;
import com.infratrack.application.port.output.*;
import com.infratrack.application.service.ActivityLogService;
import com.infratrack.application.service.AssetService;
import com.infratrack.application.service.AuthenticationService;
import com.infratrack.application.service.MonitoringService;
import com.infratrack.infrastructure.adapter.output.*;
import com.infratrack.infrastructure.persistence.SpringDataActivityRepository;
import com.infratrack.infrastructure.persistence.SpringDataAssetRepository;
import com.infratrack.infrastructure.persistence.SpringDataMetricSnapshotRepository;
import com.infratrack.infrastructure.persistence.SpringDataUserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import com.infratrack.application.port.output.PasswordEncoder;
import com.infratrack.application.port.output.UserRepository;
import com.infratrack.infrastructure.adapter.output.BCryptPasswordEncoderAdapter;
import com.infratrack.infrastructure.adapter.output.JpaUserRepository;
import io.micrometer.core.instrument.MeterRegistry;

import java.time.Duration;

@Configuration
public class BeanConfiguration {

    @Bean
    @Profile("dev")
    public AssetRepository inMemoryAssetRepository() {
        return new InMemoryAssetRepository();
    }

    @Bean
    @Profile({"demo", "prod"})
    public AssetRepository jpaAssetRepository(SpringDataAssetRepository springRepo) {
        return new JpaAssetRepository(springRepo);
    }

    @Bean
    public ManageAssetUseCase manageAssetUseCase(AssetRepository assetRepository, DomainEventPublisher domainEventPublisher) {
        return new AssetService(assetRepository, domainEventPublisher);
    }

    // --- Activity log beans ---

    @Bean
    @Profile("dev")
    public ActivityRepository inMemoryActivityRepository() {
        return new InMemoryActivityRepository();
    }

    @Bean
    @Profile({"demo", "prod"})
    public ActivityRepository jpaActivityRepository(SpringDataActivityRepository springRepo) {
        return new JpaActivityRepository(springRepo);
    }

    @Bean
    public ActivityLogUseCase activityLogUseCase(ActivityRepository activityRepository) {
        return new ActivityLogService(activityRepository);
    }

    // --- Monitoring beans ---

    @Bean
    @Profile("dev")
    public MetricSnapshotRepository inMemoryMetricSnapshotRepository() {
        return new InMemoryMetricSnapshotRepository();
    }

    @Bean
    @Profile({"demo", "prod"})
    public MetricSnapshotRepository jpaMetricSnapshotRepository(
            SpringDataMetricSnapshotRepository springRepo) {
        return new JpaMetricSnapshotRepository(springRepo);
    }

    @Bean
    public MonitorAssetUseCase monitorAssetUseCase(
            AssetRepository assetRepository,
            MetricsCollector metricsCollector,
            MetricSnapshotRepository metricSnapshotRepository,
            ActivityRepository activityRepository,
            DomainEventPublisher domainEventPublisher) {
        return new MonitoringService(assetRepository, metricsCollector, metricSnapshotRepository,
                activityRepository, domainEventPublisher);
    }

    @Bean
    @Profile("dev")
    public MetricsCollector mockMetricsCollector() {
        return new MockMetricsCollector();
    }

    @Bean
    @Profile({"demo", "prod"})
    public MetricsCollector sshMetricsCollector(
            @Value("${infratrack.ssh.port:22}") int sshPort,
            @Value("${infratrack.ssh.connection.timeout-seconds}") int timeoutSeconds,
            MeterRegistry meterRegistry) {
        return new SshMetricsCollector(sshPort, Duration.ofSeconds(timeoutSeconds), meterRegistry);
    }

    // --- User beans ---

    @Bean
    @Profile({"demo", "prod"})
    public UserRepository jpaUserRepository(SpringDataUserRepository springRepo) {
        return new JpaUserRepository(springRepo);
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoderAdapter();
    }

    @Bean
    @Profile({"demo", "prod"})
    public TokenGenerator jjwtTokenGenerator(
            @Value("${infratrack.jwt.secret}") String secret,
            @Value("${infratrack.jwt.expiration-ms}") long expirationMs) {
        return new JjwtTokenGenerator(secret, expirationMs);
    }

    @Bean
    @Profile({"demo", "prod"})
    public TokenValidator jjwtTokenValidator(
            @Value("${infratrack.jwt.secret}") String secret) {
        return new JjwtTokenValidator(secret);
    }

    @Bean
    @Profile({"demo", "prod"})
    public AuthenticateUserUseCase authenticateUserUseCase(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            TokenGenerator tokenGenerator) {
        return new AuthenticationService(userRepository, passwordEncoder, tokenGenerator);
    }

    // --- Initial data ---

    @Bean
    @Profile("prod")
    public AdminBootstrap adminBootstrap(
            SpringDataUserRepository storedUsers,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${infratrack.admin.username}") String username,
            @Value("${infratrack.admin.password}") String password) {
        return new AdminBootstrap(storedUsers, userRepository, passwordEncoder, username, password);
    }

    @Bean
    @Profile("demo")
    @ConditionalOnProperty("infratrack.demo.generate-sample-data")
    public DemoDataInitializer demoDataInitializer(
            SpringDataAssetRepository storedAssets,
            AssetRepository assetRepository,
            MetricSnapshotRepository metricSnapshotRepository,
            ActivityRepository activityRepository,
            @Value("${infratrack.demo.ssh-host}") String sshHost) {
        return new DemoDataInitializer(storedAssets, assetRepository, metricSnapshotRepository,
                activityRepository, sshHost);
    }
}


package com.infratrack.infrastructure.persistence;

import com.infratrack.application.port.output.ActivityRepository;
import com.infratrack.application.port.output.AssetRepository;
import com.infratrack.application.port.output.MetricSnapshotRepository;
import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.ActivityType;
import com.infratrack.domain.model.Asset;
import com.infratrack.domain.model.AssetId;
import com.infratrack.domain.model.AssetType;
import com.infratrack.domain.model.Credentials;
import com.infratrack.domain.model.IpAddress;
import com.infratrack.domain.model.MetricSnapshot;
import com.infratrack.infrastructure.adapter.input.MetricsScheduler;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Duration;
import java.time.Instant;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Runs the migrations and adapters against the real database engine. Skipped without Docker. */
@DisplayName("Persistence on PostgreSQL")
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(properties = "infratrack.demo.generate-sample-data=false")
@ActiveProfiles("demo")
class PostgresPersistenceTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired
    private AssetRepository assets;

    @Autowired
    private MetricSnapshotRepository metrics;

    @Autowired
    private ActivityRepository activity;

    @Autowired
    private JdbcTemplate jdbc;

    @MockitoBean
    private MetricsScheduler scheduler;

    private static Asset asset(String host) {
        return Asset.create("server", AssetType.SERVER, IpAddress.of(host), Credentials.of("root", "s3cr3t-value"));
    }

    @Test
    @DisplayName("stores the SSH password encrypted and returns it readable")
    void encryptsPasswordAtRest() {
        Asset asset = asset("10.1.0.1");
        assets.save(asset);

        String stored = jdbc.queryForObject("SELECT password FROM assets WHERE id = ?", String.class,
                asset.getId().toString());

        assertThat(stored).isNotBlank().doesNotContain("s3cr3t-value");
        assertThat(assets.findById(asset.getId()).orElseThrow().getCredentials().getPassword())
                .isEqualTo("s3cr3t-value");
    }

    @Test
    @DisplayName("returns the newest readings first and respects the limit")
    void readsNewestMetricsFirst() {
        Asset asset = asset("10.1.0.2");
        assets.save(asset);
        Instant start = Instant.parse("2026-01-01T00:00:00Z");
        for (int minute : new int[]{1, 3, 2}) {
            metrics.save(MetricSnapshot.reconstruct(asset.getId(), minute, 0, 0, start.plusSeconds(60L * minute)));
        }

        assertThat(metrics.findLatestByAssetId(asset.getId(), 2))
                .extracting(MetricSnapshot::cpuUsage).containsExactly(3.0, 2.0);
    }

    @Test
    @DisplayName("deletes the readings together with their asset")
    void deletesMetricsWithAsset() {
        Asset asset = asset("10.1.0.3");
        assets.save(asset);
        metrics.save(MetricSnapshot.of(asset.getId(), 1, 2, 3));

        assets.delete(asset.getId());

        assertThat(assets.findById(asset.getId())).isEmpty();
        assertThat(metrics.findLatestByAssetId(asset.getId(), 10)).isEmpty();
    }

    @Test
    @DisplayName("keeps the activity of a deleted asset, newest first")
    void keepsActivityOfDeletedAsset() {
        Asset asset = asset("10.1.0.5");
        assets.save(asset);
        Instant start = Instant.parse("2026-01-01T00:00:00Z");
        ActivityEntry stopped = new ActivityEntry(asset.getId(), "server", ActivityType.STOPPED_REPORTING,
                null, null, null, null, start);
        ActivityEntry resumed = new ActivityEntry(asset.getId(), "server", ActivityType.RESUMED_REPORTING,
                null, null, Duration.ofSeconds(90), null, start.plusSeconds(90));
        ActivityEntry deleted = new ActivityEntry(asset.getId(), "server", ActivityType.DELETED,
                null, null, null, "admin", start.plusSeconds(120));
        activity.save(resumed);
        activity.save(deleted);
        activity.save(stopped);
        ActivityEntry ofAnotherAsset = new ActivityEntry(AssetId.generate(), "other", ActivityType.STOPPED_REPORTING,
                null, null, null, null, start.plusSeconds(300));
        activity.save(ofAnotherAsset);

        assets.delete(asset.getId());

        assertThat(activity.findLatestByAssetId(asset.getId(), 10)).containsExactly(deleted, resumed, stopped);
        assertThat(activity.findLatest(2)).containsExactly(ofAnotherAsset, deleted);
        assertThat(activity.findLast(asset.getId(),
                Set.of(ActivityType.STOPPED_REPORTING, ActivityType.RESUMED_REPORTING))).contains(resumed);
    }

    @Test
    @DisplayName("rejects two assets with the same address")
    void enforcesUniqueAddress() {
        assets.save(asset("10.1.0.4"));

        assertThat(assets.existsByIpAddress(IpAddress.of("10.1.0.4"))).isTrue();
        assertThatThrownBy(() -> assets.save(asset("10.1.0.4")))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}

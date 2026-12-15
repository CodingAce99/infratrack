package com.infratrack.infrastructure.config;

import com.infratrack.application.port.input.ManageAssetUseCase;
import com.infratrack.application.port.output.ActivityRepository;
import com.infratrack.application.port.output.MetricSnapshotRepository;
import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.ActivityType;
import com.infratrack.domain.model.Asset;
import com.infratrack.domain.model.AssetStatus;
import com.infratrack.infrastructure.adapter.input.MetricsScheduler;
import com.infratrack.infrastructure.persistence.SpringDataAssetRepository;
import com.infratrack.infrastructure.persistence.SpringDataUserRepository;
import com.infratrack.infrastructure.persistence.UserJpaEntity;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

@DisplayName("Demo data (demo profile, empty database)")
@SpringBootTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
@ActiveProfiles("demo")
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
class DemoDataTest {

    @Autowired
    private ManageAssetUseCase assets;

    @Autowired
    private MetricSnapshotRepository metrics;

    @Autowired
    private ActivityRepository activity;

    @Autowired
    private SpringDataUserRepository users;

    @Autowired
    private SpringDataAssetRepository storedAssets;

    @Autowired
    private DemoDataInitializer initializer;

    // Keeps the scheduled sweep from opening SSH connections during the test.
    @MockitoBean
    private MetricsScheduler scheduler;

    @Test
    @DisplayName("loads demo users and assets covering every status, with one live SSH target")
    void loadsUsersAndAssets() {
        assertThat(users.findAll()).extracting(UserJpaEntity::getUsername, UserJpaEntity::getRole)
                .containsExactlyInAnyOrder(tuple("admin", "ADMIN"), tuple("viewer", "VIEWER"));
        assertThat(assets.findAllAssets()).hasSize(4)
                .extracting(Asset::getStatus).contains(AssetStatus.values());
        assertThat(assets.findAllAssets())
                .filteredOn(a -> a.getStatus() == AssetStatus.ACTIVE)
                .singleElement()
                .satisfies(a -> assertThat(a.getIpAddress().getValue()).isEqualTo("localhost"));
    }

    @Test
    @DisplayName("fills the 20 readings shown by the dashboard, ending near the current time")
    void loadsRecentHistory() {
        for (Asset asset : assets.findAllAssets()) {
            var history = metrics.findLatestByAssetId(asset.getId(), 50);

            assertThat(history).hasSize(20)
                    .allSatisfy(m -> assertThat(String.valueOf(m.cpuUsage())).matches("\\d+\\.\\d"));
            // Paused assets stop a few minutes earlier, when they were paused.
            assertThat(history.getFirst().collectedAt())
                    .isBetween(Instant.now().minus(Duration.ofMinutes(14)), Instant.now());
        }
    }

    @Test
    @DisplayName("loads an activity log that agrees with the state of the assets")
    void loadsActivity() {
        for (Asset asset : assets.findAllAssets()) {
            var entries = activity.findLatestByAssetId(asset.getId(), 50);

            assertThat(entries.getLast().type()).isEqualTo(ActivityType.CREATED);
            assertThat(entries).extracting(ActivityEntry::occurredOn).allMatch(when -> when.isBefore(Instant.now()));
            var statusChange = entries.stream().filter(e -> e.type() == ActivityType.STATUS_CHANGED).findFirst();
            assertThat(statusChange.map(ActivityEntry::newValue).orElse("ACTIVE")).isEqualTo(asset.getStatus().name());
        }
    }

    @Test
    @DisplayName("does nothing when assets already exist")
    void runsOnlyOnEmptyDatabase() {
        assets.deleteAsset(assets.findAllAssets().getFirst().getId());

        initializer.run(null);

        assertThat(storedAssets.count()).isEqualTo(3);
    }
}

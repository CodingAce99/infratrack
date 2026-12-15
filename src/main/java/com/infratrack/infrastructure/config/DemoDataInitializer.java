package com.infratrack.infrastructure.config;

import com.infratrack.application.port.output.ActivityRepository;
import com.infratrack.application.port.output.AssetRepository;
import com.infratrack.application.port.output.MetricSnapshotRepository;
import com.infratrack.domain.event.AssetCreatedEvent;
import com.infratrack.domain.event.AssetCredentialsChangedEvent;
import com.infratrack.domain.event.AssetEvent;
import com.infratrack.domain.event.AssetResumedReportingEvent;
import com.infratrack.domain.event.AssetStatusChangedEvent;
import com.infratrack.domain.event.AssetStoppedReportingEvent;
import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.Asset;
import com.infratrack.domain.model.AssetId;
import com.infratrack.domain.model.AssetStatus;
import com.infratrack.domain.model.AssetType;
import com.infratrack.domain.model.Credentials;
import com.infratrack.domain.model.IpAddress;
import com.infratrack.domain.model.MetricSnapshot;
import com.infratrack.infrastructure.persistence.SpringDataAssetRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

/**
 * Loads sample assets with some readings and activity, so the demo dashboard is not empty.
 *
 * Only one asset is ACTIVE: it points to the SSH container of docker-compose and
 * receives real readings every minute. The others use addresses reserved for
 * documentation (192.0.2.0/24, RFC 5737), so the demo never contacts a real host.
 */
public class DemoDataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataInitializer.class);

    private static final int READINGS = 20;
    private static final String ADMIN = "admin"; // created by db/demo/V3

    private final SpringDataAssetRepository storedAssets;
    private final AssetRepository assets;
    private final MetricSnapshotRepository metrics;
    private final ActivityRepository activity;
    private final String sshHost;

    public DemoDataInitializer(SpringDataAssetRepository storedAssets, AssetRepository assets,
                               MetricSnapshotRepository metrics, ActivityRepository activity, String sshHost) {
        this.storedAssets = storedAssets;
        this.assets = assets;
        this.metrics = metrics;
        this.activity = activity;
        this.sshHost = sshHost;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // count() does not decrypt credentials, so it also works after a key change.
        if (storedAssets.count() > 0) {
            return;
        }
        Instant now = Instant.now();
        // The ACTIVE asset starts near the real readings of an idle container, so its
        // chart does not jump when live data arrives.
        // sshuser/sshpass are the public credentials of docker/alpine-ssh.
        Asset web = add("web-server-01", AssetType.SERVER, sshHost, "sshpass", AssetStatus.ACTIVE, now, 5, 10, 3);
        // Paused assets have no readings after the moment they were paused.
        Instant dbPaused = now.minus(Duration.ofMinutes(2));
        Instant routerPaused = now.minus(Duration.ofMinutes(6));
        Instant sensorPaused = now.minus(Duration.ofMinutes(11));
        Asset db = add("db-server-01", AssetType.SERVER, "192.0.2.10", "not-used", AssetStatus.MAINTENANCE, dbPaused, 67, 78, 84);
        Asset router = add("edge-router-01", AssetType.ROUTER, "192.0.2.1", "not-used", AssetStatus.MAINTENANCE, routerPaused, 35, 52, 21);
        Asset sensor = add("warehouse-sensor-01", AssetType.IOT_DEVICE, "192.0.2.50", "not-used", AssetStatus.INACTIVE, sensorPaused, 8, 29, 12);

        // A plausible history that ends in the state above. Saved directly, with past dates:
        // publishing events would date everything now.
        Instant start = now.minus(Duration.ofDays(2));
        created(web, start);
        created(db, start.plusSeconds(140));
        created(router, start.plusSeconds(310));
        created(sensor, start.plusSeconds(520));
        record(new AssetCredentialsChangedEvent(db.getId(), db.getName(), now.minus(Duration.ofHours(27))), ADMIN);
        Instant outage = now.minus(Duration.ofHours(5));
        Duration downtime = Duration.ofMinutes(6);
        record(new AssetStoppedReportingEvent(web.getId(), web.getName(), outage), null);
        record(new AssetResumedReportingEvent(web.getId(), web.getName(), downtime, outage.plus(downtime)), null);
        paused(sensor, sensorPaused);
        paused(router, routerPaused);
        paused(db, dbPaused);
        log.info("Demo data loaded: 4 sample assets with {} readings each", READINGS);
    }

    private Asset add(String name, AssetType type, String host, String password, AssetStatus status,
                      Instant until, double cpu, double memory, double disk) {
        Asset asset = Asset.reconstitute(AssetId.generate(), name, type, IpAddress.of(host), status,
                Credentials.of("sshuser", password));
        assets.save(asset);

        // Fixed waves instead of random values: every demo starts with the same charts.
        for (int i = 0; i < READINGS; i++) {
            Instant collectedAt = until.minus(Duration.ofMinutes(READINGS - i));
            metrics.save(MetricSnapshot.reconstruct(asset.getId(),
                    oneDecimal(cpu * (1 + 0.15 * Math.sin(i * 0.8) + 0.1 * Math.sin(i * 2.3))),
                    oneDecimal(memory * (1 + 0.04 * Math.sin(i * 0.5) + 0.03 * Math.sin(i * 1.7))),
                    oneDecimal(disk * (1 + 0.002 * i)),
                    collectedAt));
        }
        return asset;
    }

    private void created(Asset asset, Instant when) {
        record(new AssetCreatedEvent(asset.getId(), asset.getName(), asset.getType(), asset.getIpAddress(), when), ADMIN);
    }

    private void paused(Asset asset, Instant when) {
        record(new AssetStatusChangedEvent(
                asset.getId(), asset.getName(), AssetStatus.ACTIVE, asset.getStatus(), when), ADMIN);
    }

    private void record(AssetEvent event, String actor) {
        activity.save(ActivityEntry.from(event, actor));
    }

    // Same precision as the readings collected over SSH.
    private static double oneDecimal(double value) {
        return Math.round(value * 10) / 10.0;
    }
}

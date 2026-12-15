package com.infratrack.infrastructure.config;

import com.infratrack.application.port.input.ManageAssetUseCase;
import com.infratrack.application.port.output.MetricSnapshotRepository;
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
 * Loads sample assets and a short metrics history so the demo dashboard is not empty.
 *
 * Only one asset is ACTIVE: it points to the SSH container of docker-compose and
 * receives real readings every minute. The others use addresses reserved for
 * documentation (192.0.2.0/24, RFC 5737), so the demo never contacts a real host.
 */
public class DemoDataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataInitializer.class);

    private static final int READINGS = 20; // what the dashboard charts request

    private final SpringDataAssetRepository storedAssets;
    private final ManageAssetUseCase assets;
    private final MetricSnapshotRepository metrics;
    private final String sshHost;

    public DemoDataInitializer(SpringDataAssetRepository storedAssets, ManageAssetUseCase assets,
                               MetricSnapshotRepository metrics, String sshHost) {
        this.storedAssets = storedAssets;
        this.assets = assets;
        this.metrics = metrics;
        this.sshHost = sshHost;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // count() does not decrypt credentials, so it also works after a key change.
        if (storedAssets.count() > 0) {
            return;
        }
        // The ACTIVE asset starts near the real readings of an idle container, so its
        // chart does not jump when live data arrives.
        // sshuser/sshpass are the public credentials of docker/alpine-ssh.
        add("web-server-01", AssetType.SERVER, sshHost, "sshpass", AssetStatus.ACTIVE, 5, 10, 3);
        add("db-server-01", AssetType.SERVER, "192.0.2.10", "not-used", AssetStatus.MAINTENANCE, 67, 78, 84);
        add("edge-router-01", AssetType.ROUTER, "192.0.2.1", "not-used", AssetStatus.MAINTENANCE, 35, 52, 21);
        add("warehouse-sensor-01", AssetType.IOT_DEVICE, "192.0.2.50", "not-used", AssetStatus.INACTIVE, 8, 29, 12);
        log.info("Demo data loaded: 4 sample assets with {} readings each", READINGS);
    }

    private void add(String name, AssetType type, String host, String password, AssetStatus status,
                     double cpu, double memory, double disk) {
        Asset asset = assets.createAsset(
                Asset.create(name, type, IpAddress.of(host), Credentials.of("sshuser", password)));
        AssetId id = asset.getId();
        if (asset.getStatus() != status) {
            assets.updateAssetStatus(id, status);
        }

        // Fixed waves instead of random values: every demo starts with the same charts.
        Instant now = Instant.now();
        for (int i = 0; i < READINGS; i++) {
            Instant collectedAt = now.minus(Duration.ofMinutes(READINGS - i));
            metrics.save(MetricSnapshot.reconstruct(id,
                    oneDecimal(cpu * (1 + 0.15 * Math.sin(i * 0.8) + 0.1 * Math.sin(i * 2.3))),
                    oneDecimal(memory * (1 + 0.04 * Math.sin(i * 0.5) + 0.03 * Math.sin(i * 1.7))),
                    oneDecimal(disk * (1 + 0.002 * i)),
                    collectedAt));
        }
    }

    // Same precision as the readings collected over SSH.
    private static double oneDecimal(double value) {
        return Math.round(value * 10) / 10.0;
    }
}

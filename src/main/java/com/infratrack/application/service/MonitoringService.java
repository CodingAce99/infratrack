package com.infratrack.application.service;

import com.infratrack.application.port.input.MonitorAssetUseCase;
import com.infratrack.application.port.output.ActivityRepository;
import com.infratrack.application.port.output.AssetRepository;
import com.infratrack.application.port.output.DomainEventPublisher;
import com.infratrack.application.port.output.MetricSnapshotRepository;
import com.infratrack.application.port.output.MetricsCollector;
import com.infratrack.domain.event.AssetResumedReportingEvent;
import com.infratrack.domain.event.AssetStoppedReportingEvent;
import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.ActivityType;
import com.infratrack.domain.model.Asset;
import com.infratrack.domain.model.AssetId;
import com.infratrack.domain.model.AssetStatus;
import com.infratrack.domain.model.MetricSnapshot;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.Duration;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Consumer;


public class MonitoringService implements MonitorAssetUseCase {

    private final AssetRepository assetRepository;
    private final MetricsCollector metricsCollector;
    private final MetricSnapshotRepository snapshotRepository;
    private final ActivityRepository activity;
    private final DomainEventPublisher publisher;

    /** A status change starts a new period: what happened before a pause no longer counts. */
    private static final Set<ActivityType> AVAILABILITY = EnumSet.of(
            ActivityType.STOPPED_REPORTING, ActivityType.RESUMED_REPORTING, ActivityType.STATUS_CHANGED);

    private static final Logger log = LoggerFactory.getLogger(MonitoringService.class);

    public MonitoringService(
            AssetRepository assetRepository,
            MetricsCollector metricsCollector,
            MetricSnapshotRepository snapshotRepository,
            ActivityRepository activity,
            DomainEventPublisher publisher
    ) {
        this.assetRepository = Objects.requireNonNull(assetRepository, "assetRepository cannot be null");
        this.metricsCollector = Objects.requireNonNull(metricsCollector, "metricsCollector cannot be null");
        this.snapshotRepository = Objects.requireNonNull(snapshotRepository, "snapshotRepository cannot be null");
        this.activity = Objects.requireNonNull(activity, "activity cannot be null");
        this.publisher = Objects.requireNonNull(publisher, "publisher cannot be null");
    }

    @Override
    public MetricSnapshot collectNow(AssetId assetId) {
        Asset asset = assetRepository.findById(assetId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Asset Not Found: " + assetId.getValue()
                ));

        MetricSnapshot snapshot;
        try {
            snapshot = metricsCollector.collect(asset);
        } catch (RuntimeException e) {
            updateActivity(asset, this::reportFailure);
            throw e;
        }
        snapshotRepository.save(snapshot);
        updateActivity(asset, this::reportSuccess);
        return snapshot;
    }

    /** A problem with the activity log must not lose the reading, nor hide why there is none. */
    private void updateActivity(Asset asset, Consumer<Asset> report) {
        try {
            report.accept(asset);
        } catch (RuntimeException e) {
            log.error("Could not update the activity of asset {}", asset.getId(), e);
        }
    }

    private void reportFailure(Asset asset) {
        // Connecting may take seconds, and the asset may have been paused or deleted meanwhile.
        boolean stillActive = assetRepository.findById(asset.getId())
                .filter(current -> current.getStatus() == AssetStatus.ACTIVE)
                .isPresent();
        if (stillActive && stoppedReportingAt(asset).isEmpty()) {
            publisher.publish(AssetStoppedReportingEvent.of(asset.getId(), asset.getName()));
        }
    }

    private void reportSuccess(Asset asset) {
        stoppedReportingAt(asset).ifPresent(since -> publisher.publish(AssetResumedReportingEvent.of(
                asset.getId(), asset.getName(), Duration.between(since, Instant.now()))));
    }

    /**
     * Read from the log instead of kept in memory, so a restart neither repeats an
     * interruption nor forgets to close it.
     */
    private Optional<Instant> stoppedReportingAt(Asset asset) {
        return activity.findLast(asset.getId(), AVAILABILITY)
                .filter(entry -> entry.type() == ActivityType.STOPPED_REPORTING)
                .map(ActivityEntry::occurredOn);
    }

    @Override
    public List<MetricSnapshot> getHistory(AssetId assetId, int limit) {
        return snapshotRepository.findLatestByAssetId(assetId, limit);
    }

    @Override
    public void collectAllActive() {
        List<Asset> activeAssets = assetRepository.findAll().stream()
                .filter(asset -> asset.getStatus() == AssetStatus.ACTIVE)
                .toList();

        log.info("Collecting metrics for {} active assets", activeAssets.size());

        activeAssets.forEach(asset ->
                Thread.startVirtualThread(() -> {
                    try {
                        collectNow(asset.getId());
                    } catch (Exception e) {
                        log.error("Metrics collection failed for asset {}: {}",
                                asset.getId(), e.getMessage());
                    }
                })
        );
    }
}

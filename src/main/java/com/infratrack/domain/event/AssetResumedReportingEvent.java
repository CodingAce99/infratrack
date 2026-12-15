package com.infratrack.domain.event;

import com.infratrack.domain.model.AssetId;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

/** An asset that had stopped reporting gave a reading again. */
public record AssetResumedReportingEvent(
        AssetId assetId,
        String assetName,
        Duration downtime,
        Instant occurredOn
) implements AssetEvent {

    public AssetResumedReportingEvent {
        Objects.requireNonNull(assetId, "assetId cannot be null");
        Objects.requireNonNull(assetName, "assetName cannot be null");
        Objects.requireNonNull(downtime, "downtime cannot be null");
        Objects.requireNonNull(occurredOn, "occurredOn cannot be null");
    }

    /** Records the event at the current time. */
    public static AssetResumedReportingEvent of(AssetId assetId, String assetName, Duration downtime) {
        return new AssetResumedReportingEvent(assetId, assetName, downtime, Instant.now());
    }
}

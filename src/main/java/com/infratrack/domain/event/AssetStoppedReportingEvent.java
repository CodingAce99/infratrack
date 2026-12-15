package com.infratrack.domain.event;

import com.infratrack.domain.model.AssetId;

import java.time.Instant;
import java.util.Objects;

/** An active asset gave no reading: it does not answer, or it rejects the credentials. */
public record AssetStoppedReportingEvent(
        AssetId assetId,
        String assetName,
        Instant occurredOn
) implements AssetEvent {

    public AssetStoppedReportingEvent {
        Objects.requireNonNull(assetId, "assetId cannot be null");
        Objects.requireNonNull(assetName, "assetName cannot be null");
        Objects.requireNonNull(occurredOn, "occurredOn cannot be null");
    }

    /** Records the event at the current time. */
    public static AssetStoppedReportingEvent of(AssetId assetId, String assetName) {
        return new AssetStoppedReportingEvent(assetId, assetName, Instant.now());
    }
}

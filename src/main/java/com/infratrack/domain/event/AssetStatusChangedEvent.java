package com.infratrack.domain.event;

import com.infratrack.domain.model.AssetId;
import com.infratrack.domain.model.AssetStatus;

import java.time.Instant;
import java.util.Objects;

/** The configured status of an asset changed. */
public record AssetStatusChangedEvent(
        AssetId assetId,
        String assetName,
        AssetStatus previousStatus,
        AssetStatus newStatus,
        Instant occurredOn
) implements AssetEvent {

    public AssetStatusChangedEvent {
        Objects.requireNonNull(assetId, "assetId cannot be null");
        Objects.requireNonNull(assetName, "assetName cannot be null");
        Objects.requireNonNull(previousStatus, "previousStatus cannot be null");
        Objects.requireNonNull(newStatus, "newStatus cannot be null");
        Objects.requireNonNull(occurredOn, "occurredOn cannot be null");
    }

    /** Records the event at the current time. */
    public static AssetStatusChangedEvent of(AssetId assetId, String assetName, AssetStatus previousStatus, AssetStatus newStatus) {
        return new AssetStatusChangedEvent(assetId, assetName, previousStatus, newStatus, Instant.now());
    }
}

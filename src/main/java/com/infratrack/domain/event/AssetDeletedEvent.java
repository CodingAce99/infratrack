package com.infratrack.domain.event;

import com.infratrack.domain.model.AssetId;

import java.time.Instant;
import java.util.Objects;

/** An asset was removed, together with its readings. */
public record AssetDeletedEvent(
        AssetId assetId,
        String assetName,
        Instant occurredOn
) implements AssetEvent {

    public AssetDeletedEvent {
        Objects.requireNonNull(assetId, "assetId cannot be null");
        Objects.requireNonNull(assetName, "assetName cannot be null");
        Objects.requireNonNull(occurredOn, "occurredOn cannot be null");
    }

    /** Records the event at the current time. */
    public static AssetDeletedEvent of(AssetId assetId, String assetName) {
        return new AssetDeletedEvent(assetId, assetName, Instant.now());
    }
}

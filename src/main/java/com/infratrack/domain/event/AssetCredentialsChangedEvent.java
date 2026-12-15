package com.infratrack.domain.event;

import com.infratrack.domain.model.AssetId;

import java.time.Instant;
import java.util.Objects;

/** The SSH credentials of an asset changed. The event never carries them. */
public record AssetCredentialsChangedEvent(
        AssetId assetId,
        String assetName,
        Instant occurredOn
) implements AssetEvent {

    public AssetCredentialsChangedEvent {
        Objects.requireNonNull(assetId, "assetId cannot be null");
        Objects.requireNonNull(assetName, "assetName cannot be null");
        Objects.requireNonNull(occurredOn, "occurredOn cannot be null");
    }

    /** Records the event at the current time. */
    public static AssetCredentialsChangedEvent of(AssetId assetId, String assetName) {
        return new AssetCredentialsChangedEvent(assetId, assetName, Instant.now());
    }
}

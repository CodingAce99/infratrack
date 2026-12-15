package com.infratrack.domain.event;

import com.infratrack.domain.model.AssetId;
import com.infratrack.domain.model.AssetType;
import com.infratrack.domain.model.IpAddress;

import java.time.Instant;
import java.util.Objects;

/** An asset was added to the inventory. */
public record AssetCreatedEvent(
        AssetId assetId,
        String assetName,
        AssetType assetType,
        IpAddress address,
        Instant occurredOn
) implements AssetEvent {

    public AssetCreatedEvent {
        Objects.requireNonNull(assetId, "assetId cannot be null");
        Objects.requireNonNull(assetName, "assetName cannot be null");
        Objects.requireNonNull(assetType, "assetType cannot be null");
        Objects.requireNonNull(address, "address cannot be null");
        Objects.requireNonNull(occurredOn, "occurredOn cannot be null");
    }

    /** Records the event at the current time. */
    public static AssetCreatedEvent of(AssetId assetId, String assetName, AssetType assetType, IpAddress address) {
        return new AssetCreatedEvent(assetId, assetName, assetType, address, Instant.now());
    }
}

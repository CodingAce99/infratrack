package com.infratrack.domain.event;

import com.infratrack.domain.model.AssetId;
import com.infratrack.domain.model.IpAddress;

import java.time.Instant;
import java.util.Objects;

/** An asset moved to another address. */
public record AssetAddressChangedEvent(
        AssetId assetId,
        String assetName,
        IpAddress previousAddress,
        IpAddress newAddress,
        Instant occurredOn
) implements AssetEvent {

    public AssetAddressChangedEvent {
        Objects.requireNonNull(assetId, "assetId cannot be null");
        Objects.requireNonNull(assetName, "assetName cannot be null");
        Objects.requireNonNull(previousAddress, "previousAddress cannot be null");
        Objects.requireNonNull(newAddress, "newAddress cannot be null");
        Objects.requireNonNull(occurredOn, "occurredOn cannot be null");
    }

    /** Records the event at the current time. */
    public static AssetAddressChangedEvent of(AssetId assetId, String assetName, IpAddress previousAddress, IpAddress newAddress) {
        return new AssetAddressChangedEvent(assetId, assetName, previousAddress, newAddress, Instant.now());
    }
}

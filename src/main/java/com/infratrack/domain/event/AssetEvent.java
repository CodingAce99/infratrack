package com.infratrack.domain.event;

import com.infratrack.domain.model.AssetId;

import java.time.Instant;

/**
 * Something that happened to an asset. The family is sealed, so the compiler points out
 * every place that must handle a new kind of event.
 *
 * Events carry the asset name because they outlive the asset: a deleted one can no
 * longer be looked up.
 */
public sealed interface AssetEvent permits
        AssetCreatedEvent, AssetDeletedEvent, AssetStatusChangedEvent, AssetAddressChangedEvent,
        AssetCredentialsChangedEvent, AssetStoppedReportingEvent, AssetResumedReportingEvent {

    AssetId assetId();

    String assetName();

    Instant occurredOn();
}

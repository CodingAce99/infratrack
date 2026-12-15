package com.infratrack.domain.model;

import com.infratrack.domain.event.AssetAddressChangedEvent;
import com.infratrack.domain.event.AssetCreatedEvent;
import com.infratrack.domain.event.AssetCredentialsChangedEvent;
import com.infratrack.domain.event.AssetDeletedEvent;
import com.infratrack.domain.event.AssetEvent;
import com.infratrack.domain.event.AssetResumedReportingEvent;
import com.infratrack.domain.event.AssetStatusChangedEvent;
import com.infratrack.domain.event.AssetStoppedReportingEvent;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

/**
 * One line of the activity log.
 *
 * @param previousValue what it was before, when the change has a before
 * @param newValue      what it is now, when there is a value to show. Never a credential
 * @param downtime      how long the asset went without reporting, only when it resumes
 * @param actor         who did it; {@code null} when monitoring found it
 */
public record ActivityEntry(
        AssetId assetId,
        String assetName,
        ActivityType type,
        String previousValue,
        String newValue,
        Duration downtime,
        String actor,
        Instant occurredOn
) {
    public ActivityEntry {
        Objects.requireNonNull(assetId, "assetId cannot be null");
        Objects.requireNonNull(assetName, "assetName cannot be null");
        Objects.requireNonNull(type, "type cannot be null");
        Objects.requireNonNull(occurredOn, "occurredOn cannot be null");
    }

    public static ActivityEntry from(AssetEvent event, String actor) {
        return switch (event) {
            case AssetCreatedEvent e -> entry(e, ActivityType.CREATED, null, e.address().getValue(), null, actor);
            case AssetDeletedEvent e -> entry(e, ActivityType.DELETED, null, null, null, actor);
            case AssetStatusChangedEvent e -> entry(e, ActivityType.STATUS_CHANGED,
                    e.previousStatus().name(), e.newStatus().name(), null, actor);
            case AssetAddressChangedEvent e -> entry(e, ActivityType.ADDRESS_CHANGED,
                    e.previousAddress().getValue(), e.newAddress().getValue(), null, actor);
            case AssetCredentialsChangedEvent e -> entry(e, ActivityType.CREDENTIALS_CHANGED, null, null, null, actor);
            case AssetStoppedReportingEvent e -> entry(e, ActivityType.STOPPED_REPORTING, null, null, null, actor);
            case AssetResumedReportingEvent e -> entry(e, ActivityType.RESUMED_REPORTING, null, null, e.downtime(), actor);
        };
    }

    private static ActivityEntry entry(AssetEvent event, ActivityType type, String previousValue, String newValue,
                                       Duration downtime, String actor) {
        return new ActivityEntry(event.assetId(), event.assetName(), type, previousValue, newValue,
                downtime, actor, event.occurredOn());
    }
}

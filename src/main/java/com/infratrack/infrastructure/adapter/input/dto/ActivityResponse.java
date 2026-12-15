package com.infratrack.infrastructure.adapter.input.dto;

import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.ActivityType;

import java.time.Instant;

/** {@code actor} is null when monitoring found the event. */
public record ActivityResponse(
        String assetId,
        String assetName,
        ActivityType type,
        String previousValue,
        String newValue,
        Long downtimeSeconds,
        String actor,
        Instant occurredAt
) {
    public static ActivityResponse from(ActivityEntry entry) {
        return new ActivityResponse(
                entry.assetId().toString(),
                entry.assetName(),
                entry.type(),
                entry.previousValue(),
                entry.newValue(),
                entry.downtime() == null ? null : entry.downtime().toSeconds(),
                entry.actor(),
                entry.occurredOn()
        );
    }
}

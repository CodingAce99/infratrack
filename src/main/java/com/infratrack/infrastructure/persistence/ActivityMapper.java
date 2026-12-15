package com.infratrack.infrastructure.persistence;

import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.AssetId;

import java.time.Duration;
import java.util.UUID;

public class ActivityMapper {

    private ActivityMapper() {
        // Utility class -- not instantiable
    }

    public static ActivityJpaEntity toJpaEntity(ActivityEntry entry) {
        return new ActivityJpaEntity(
                UUID.randomUUID().toString(),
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

    public static ActivityEntry fromJpaEntity(ActivityJpaEntity entity) {
        Long downtime = entity.getDowntimeSeconds();
        return new ActivityEntry(
                AssetId.of(entity.getAssetId()),
                entity.getAssetName(),
                entity.getType(),
                entity.getPreviousValue(),
                entity.getNewValue(),
                downtime == null ? null : Duration.ofSeconds(downtime),
                entity.getActor(),
                entity.getOccurredAt()
        );
    }
}

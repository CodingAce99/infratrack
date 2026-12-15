package com.infratrack.infrastructure.persistence;

import com.infratrack.domain.model.ActivityType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "activity")
public class ActivityJpaEntity {

    @Id
    private String id;

    @Column(name = "asset_id", nullable = false)
    private String assetId;

    @Column(name = "asset_name", nullable = false)
    private String assetName;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false)
    private ActivityType type;

    @Column(name = "previous_value")
    private String previousValue;

    @Column(name = "new_value")
    private String newValue;

    @Column(name = "downtime_seconds")
    private Long downtimeSeconds;

    @Column(name = "actor")
    private String actor;

    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;

    protected ActivityJpaEntity() {}

    public ActivityJpaEntity(String id, String assetId, String assetName, ActivityType type, String previousValue,
                             String newValue, Long downtimeSeconds, String actor, Instant occurredAt) {
        this.id = id;
        this.assetId = assetId;
        this.assetName = assetName;
        this.type = type;
        this.previousValue = previousValue;
        this.newValue = newValue;
        this.downtimeSeconds = downtimeSeconds;
        this.actor = actor;
        this.occurredAt = occurredAt;
    }

    public String getAssetId() { return assetId; }
    public String getAssetName() { return assetName; }
    public ActivityType getType() { return type; }
    public String getPreviousValue() { return previousValue; }
    public String getNewValue() { return newValue; }
    public Long getDowntimeSeconds() { return downtimeSeconds; }
    public String getActor() { return actor; }
    public Instant getOccurredAt() { return occurredAt; }
}

-- V4: Activity log. One row per thing that happened to an asset.

CREATE TABLE activity (
    id               VARCHAR(36)  PRIMARY KEY,
    -- No foreign key on purpose: the history of an asset must survive its deletion.
    asset_id         VARCHAR(36)  NOT NULL,
    asset_name       VARCHAR(255) NOT NULL,
    type             VARCHAR(30)  NOT NULL,
    previous_value   VARCHAR(255),
    new_value        VARCHAR(255),
    downtime_seconds BIGINT,
    actor            VARCHAR(50),  -- NULL when monitoring found the event
    occurred_at      TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_activity_time ON activity(occurred_at DESC);
CREATE INDEX idx_activity_asset_time ON activity(asset_id, occurred_at DESC);

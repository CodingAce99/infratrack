package com.infratrack.application.service;

import com.infratrack.application.port.input.ActivityLogUseCase;
import com.infratrack.application.port.output.ActivityRepository;
import com.infratrack.domain.event.AssetEvent;
import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.AssetId;

import java.util.List;
import java.util.Objects;

public class ActivityLogService implements ActivityLogUseCase {

    private final ActivityRepository activity;

    public ActivityLogService(ActivityRepository activity) {
        this.activity = Objects.requireNonNull(activity, "ActivityRepository cannot be null");
    }

    @Override
    public void record(AssetEvent event, String actor) {
        activity.save(ActivityEntry.from(event, actor));
    }

    @Override
    public List<ActivityEntry> latest(int limit) {
        return activity.findLatest(limit);
    }

    @Override
    public List<ActivityEntry> latestOf(AssetId assetId, int limit) {
        return activity.findLatestByAssetId(assetId, limit);
    }
}

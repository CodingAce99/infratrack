package com.infratrack.application.port.input;

import com.infratrack.domain.event.AssetEvent;
import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.AssetId;

import java.util.List;

public interface ActivityLogUseCase {

    /** @param actor who caused the event; {@code null} when monitoring found it */
    void record(AssetEvent event, String actor);

    List<ActivityEntry> latest(int limit);

    List<ActivityEntry> latestOf(AssetId assetId, int limit);
}

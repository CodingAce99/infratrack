package com.infratrack.application.port.output;

import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.ActivityType;
import com.infratrack.domain.model.AssetId;

import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Stores the activity log. Entries are only added, never changed. */
public interface ActivityRepository {

    void save(ActivityEntry entry);

    /** Newest first. */
    List<ActivityEntry> findLatest(int limit);

    /** Newest first. Includes assets that no longer exist. */
    List<ActivityEntry> findLatestByAssetId(AssetId assetId, int limit);

    /** The most recent entry of the asset among the given types. */
    Optional<ActivityEntry> findLast(AssetId assetId, Set<ActivityType> types);
}

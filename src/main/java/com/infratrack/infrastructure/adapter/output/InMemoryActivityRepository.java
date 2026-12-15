package com.infratrack.infrastructure.adapter.output;

import com.infratrack.application.port.output.ActivityRepository;
import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.ActivityType;
import com.infratrack.domain.model.AssetId;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Stream;

/** Used in the dev profile. Safe to write from several collection threads. */
public class InMemoryActivityRepository implements ActivityRepository {

    private final List<ActivityEntry> store = new CopyOnWriteArrayList<>();

    @Override
    public void save(ActivityEntry entry) {
        store.add(entry);
    }

    @Override
    public List<ActivityEntry> findLatest(int limit) {
        return newestFirst().limit(limit).toList();
    }

    @Override
    public List<ActivityEntry> findLatestByAssetId(AssetId assetId, int limit) {
        return newestFirst().filter(entry -> entry.assetId().equals(assetId)).limit(limit).toList();
    }

    @Override
    public Optional<ActivityEntry> findLast(AssetId assetId, Set<ActivityType> types) {
        return newestFirst()
                .filter(entry -> entry.assetId().equals(assetId) && types.contains(entry.type()))
                .findFirst();
    }

    private Stream<ActivityEntry> newestFirst() {
        // Reversed first: the sort is stable, so of two entries with the same time the last one saved wins.
        return store.reversed().stream().sorted(Comparator.comparing(ActivityEntry::occurredOn).reversed());
    }
}

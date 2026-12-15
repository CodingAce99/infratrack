package com.infratrack.infrastructure.adapter.output;

import com.infratrack.application.port.output.ActivityRepository;
import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.ActivityType;
import com.infratrack.domain.model.AssetId;
import com.infratrack.infrastructure.persistence.ActivityMapper;
import com.infratrack.infrastructure.persistence.SpringDataActivityRepository;
import org.springframework.data.domain.Limit;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

public class JpaActivityRepository implements ActivityRepository {

    private final SpringDataActivityRepository springRepo;

    public JpaActivityRepository(SpringDataActivityRepository springRepo) {
        this.springRepo = Objects.requireNonNull(springRepo, "springRepo cannot be null");
    }

    @Override
    public void save(ActivityEntry entry) {
        springRepo.save(ActivityMapper.toJpaEntity(entry));
    }

    @Override
    public List<ActivityEntry> findLatest(int limit) {
        return springRepo.findByOrderByOccurredAtDesc(Limit.of(limit))
                .stream().map(ActivityMapper::fromJpaEntity).toList();
    }

    @Override
    public List<ActivityEntry> findLatestByAssetId(AssetId assetId, int limit) {
        return springRepo.findByAssetIdOrderByOccurredAtDesc(assetId.toString(), Limit.of(limit))
                .stream().map(ActivityMapper::fromJpaEntity).toList();
    }

    @Override
    public Optional<ActivityEntry> findLast(AssetId assetId, Set<ActivityType> types) {
        return springRepo.findFirstByAssetIdAndTypeInOrderByOccurredAtDesc(assetId.toString(), types)
                .map(ActivityMapper::fromJpaEntity);
    }
}

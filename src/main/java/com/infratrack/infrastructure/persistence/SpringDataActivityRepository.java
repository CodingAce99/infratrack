package com.infratrack.infrastructure.persistence;

import com.infratrack.domain.model.ActivityType;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface SpringDataActivityRepository extends JpaRepository<ActivityJpaEntity, String> {

    List<ActivityJpaEntity> findByOrderByOccurredAtDesc(Limit limit);

    List<ActivityJpaEntity> findByAssetIdOrderByOccurredAtDesc(String assetId, Limit limit);

    Optional<ActivityJpaEntity> findFirstByAssetIdAndTypeInOrderByOccurredAtDesc(
            String assetId, Collection<ActivityType> types);
}

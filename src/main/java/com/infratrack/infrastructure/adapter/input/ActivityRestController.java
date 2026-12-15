package com.infratrack.infrastructure.adapter.input;

import com.infratrack.application.port.input.ActivityLogUseCase;
import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.AssetId;
import com.infratrack.infrastructure.adapter.input.dto.ActivityResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/v1/activity")
public class ActivityRestController {

    private final ActivityLogUseCase activityLog;

    public ActivityRestController(ActivityLogUseCase activityLog) {
        this.activityLog = Objects.requireNonNull(activityLog, "ActivityLogUseCase cannot be null");
    }

    /** Newest first. With {@code assetId}, only the entries of that asset. */
    @GetMapping
    public List<ActivityResponse> getActivity(
            @RequestParam(required = false) String assetId,
            @RequestParam(defaultValue = "100") @Min(1) @Max(200) int limit) {
        List<ActivityEntry> entries = assetId == null
                ? activityLog.latest(limit)
                : activityLog.latestOf(AssetId.of(assetId), limit);
        return entries.stream().map(ActivityResponse::from).toList();
    }
}

package com.infratrack.infrastructure.adapter.input;

import com.infratrack.application.port.input.ActivityLogUseCase;
import com.infratrack.domain.event.AssetEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.Objects;

/**
 * Writes every domain event to the activity log.
 *
 * Events are delivered in the thread that published them, so the authenticated user of the
 * request is still available. Monitoring publishes from its own threads, without a user.
 */
@Component
public class ActivityEventListener {

    private static final Logger log = LoggerFactory.getLogger(ActivityEventListener.class);

    private final ActivityLogUseCase activityLog;

    public ActivityEventListener(ActivityLogUseCase activityLog) {
        this.activityLog = Objects.requireNonNull(activityLog, "ActivityLogUseCase cannot be null");
    }

    @EventListener
    public void on(AssetEvent event) {
        try {
            activityLog.record(event, currentUser());
        } catch (RuntimeException e) {
            // The change is already saved: failing here would tell the caller it was not.
            log.error("Could not record {} of asset {}", event.getClass().getSimpleName(), event.assetId(), e);
        }
    }

    private static String currentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        // The dev profile has no login: its requests carry an anonymous authentication.
        return authentication == null || authentication instanceof AnonymousAuthenticationToken
                ? null
                : authentication.getName();
    }
}

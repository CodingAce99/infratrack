package com.infratrack.infrastructure.adapter.input;

import com.infratrack.application.port.input.ActivityLogUseCase;
import com.infratrack.domain.event.AssetDeletedEvent;
import com.infratrack.domain.model.AssetId;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

@DisplayName("ActivityEventListener — who did it, and what happens when the log fails")
class ActivityEventListenerTest {

    private final ActivityLogUseCase activityLog = mock(ActivityLogUseCase.class);
    private final ActivityEventListener listener = new ActivityEventListener(activityLog);
    private final AssetDeletedEvent event = AssetDeletedEvent.of(AssetId.generate(), "web-01");

    @AfterEach
    void clearUser() {
        SecurityContextHolder.clearContext();
    }

    private static void loggedIn(Authentication authentication) {
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }

    @Test
    @DisplayName("records the authenticated user")
    void recordsUser() {
        loggedIn(new UsernamePasswordAuthenticationToken("admin", null, AuthorityUtils.createAuthorityList("ROLE_ADMIN")));

        listener.on(event);

        verify(activityLog).record(event, "admin");
    }

    @Test
    @DisplayName("records no user for events from monitoring threads")
    void recordsNoUserWithoutRequest() {
        listener.on(event);

        verify(activityLog).record(event, null);
    }

    @Test
    @DisplayName("records no user when the request is anonymous")
    void recordsNoUserWhenAnonymous() {
        loggedIn(new AnonymousAuthenticationToken("key", "anonymousUser", AuthorityUtils.createAuthorityList("ROLE_ANONYMOUS")));

        listener.on(event);

        verify(activityLog).record(event, null);
    }

    @Test
    @DisplayName("does not fail the operation when the log cannot be written")
    void survivesLogFailure() {
        doThrow(new IllegalStateException("database down")).when(activityLog).record(any(), any());

        assertThatCode(() -> listener.on(event)).doesNotThrowAnyException();
    }
}

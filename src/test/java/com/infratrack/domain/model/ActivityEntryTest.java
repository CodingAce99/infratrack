package com.infratrack.domain.model;

import com.infratrack.domain.event.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import java.time.Duration;
import java.time.Instant;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.params.provider.Arguments.arguments;

@DisplayName("ActivityEntry — one line of the activity log")
class ActivityEntryTest {

    private static final AssetId ID = AssetId.generate();
    private static final Instant WHEN = Instant.parse("2026-12-15T10:00:00Z");
    private static final String NAME = "web-01";

    static Stream<org.junit.jupiter.params.provider.Arguments> events() {
        IpAddress before = IpAddress.of("10.0.0.1");
        IpAddress after = IpAddress.of("10.0.0.2");
        Duration downtime = Duration.ofMinutes(6);
        return Stream.of(
                arguments(new AssetCreatedEvent(ID, NAME, AssetType.SERVER, before, WHEN),
                        ActivityType.CREATED, null, "10.0.0.1", null),
                arguments(new AssetDeletedEvent(ID, NAME, WHEN), ActivityType.DELETED, null, null, null),
                arguments(new AssetStatusChangedEvent(ID, NAME, AssetStatus.ACTIVE, AssetStatus.MAINTENANCE, WHEN),
                        ActivityType.STATUS_CHANGED, "ACTIVE", "MAINTENANCE", null),
                arguments(new AssetAddressChangedEvent(ID, NAME, before, after, WHEN),
                        ActivityType.ADDRESS_CHANGED, "10.0.0.1", "10.0.0.2", null),
                arguments(new AssetCredentialsChangedEvent(ID, NAME, WHEN),
                        ActivityType.CREDENTIALS_CHANGED, null, null, null),
                arguments(new AssetStoppedReportingEvent(ID, NAME, WHEN),
                        ActivityType.STOPPED_REPORTING, null, null, null),
                arguments(new AssetResumedReportingEvent(ID, NAME, downtime, WHEN),
                        ActivityType.RESUMED_REPORTING, null, null, downtime));
    }

    @ParameterizedTest(name = "{1}")
    @MethodSource("events")
    @DisplayName("keeps what each event says")
    void mapsEveryEvent(AssetEvent event, ActivityType type, String previousValue, String newValue, Duration downtime) {
        assertThat(ActivityEntry.from(event, "admin"))
                .isEqualTo(new ActivityEntry(ID, NAME, type, previousValue, newValue, downtime, "admin", WHEN));
    }

    @Test
    @DisplayName("accepts no actor, for what monitoring finds")
    void acceptsNoActor() {
        assertThat(ActivityEntry.from(new AssetStoppedReportingEvent(ID, NAME, WHEN), null).actor()).isNull();
    }
}

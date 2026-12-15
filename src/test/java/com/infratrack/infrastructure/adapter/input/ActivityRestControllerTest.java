package com.infratrack.infrastructure.adapter.input;

import com.infratrack.application.port.input.ActivityLogUseCase;
import com.infratrack.domain.model.ActivityEntry;
import com.infratrack.domain.model.ActivityType;
import com.infratrack.domain.model.AssetId;
import com.infratrack.infrastructure.config.SecurityConfig;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.hamcrest.Matchers.nullValue;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@DisplayName("ActivityRestController")
@WebMvcTest(ActivityRestController.class)
@Import(SecurityConfig.class)
@ActiveProfiles("dev")
class ActivityRestControllerTest {

    private static final AssetId ID = AssetId.of("123e4567-e89b-12d3-a456-426614174000");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ActivityLogUseCase activityLog;

    private static ActivityEntry resumed() {
        return new ActivityEntry(ID, "web-01", ActivityType.RESUMED_REPORTING, null, null,
                Duration.ofMinutes(6), null, Instant.parse("2026-12-15T10:30:00Z"));
    }

    @Test
    @DisplayName("returns the last 100 entries by default")
    void returnsLatest() throws Exception {
        when(activityLog.latest(100)).thenReturn(List.of(resumed()));

        mockMvc.perform(get("/api/v1/activity"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].assetId").value(ID.toString()))
                .andExpect(jsonPath("$[0].assetName").value("web-01"))
                .andExpect(jsonPath("$[0].type").value("RESUMED_REPORTING"))
                .andExpect(jsonPath("$[0].downtimeSeconds").value(360))
                .andExpect(jsonPath("$[0].actor").value(nullValue()))
                .andExpect(jsonPath("$[0].occurredAt").value("2026-12-15T10:30:00Z"));
    }

    @Test
    @DisplayName("returns the entries of one asset")
    void returnsEntriesOfAsset() throws Exception {
        when(activityLog.latestOf(ID, 5)).thenReturn(List.of(resumed()));

        mockMvc.perform(get("/api/v1/activity").param("assetId", ID.toString()).param("limit", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 200})
    @DisplayName("accepts the smallest and the largest limit")
    void acceptsLimitBounds(int limit) throws Exception {
        when(activityLog.latest(limit)).thenReturn(List.of(resumed()));

        mockMvc.perform(get("/api/v1/activity").param("limit", String.valueOf(limit)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @ParameterizedTest
    @ValueSource(strings = {"limit=0", "limit=201", "limit=x", "assetId=not-a-uuid"})
    @DisplayName("rejects invalid parameters with 400")
    void rejectsInvalidParameters(String query) throws Exception {
        mockMvc.perform(get("/api/v1/activity?" + query)).andExpect(status().isBadRequest());
    }
}

package com.infratrack.infrastructure.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.infratrack.infrastructure.adapter.input.MetricsScheduler;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The whole path: HTTP request, real token, event, listener, database and back. */
@DisplayName("Activity log, end to end")
@SpringBootTest(properties = "infratrack.demo.generate-sample-data=false")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class ActivityLogTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper json;

    @MockitoBean
    private MetricsScheduler scheduler;

    private String login(String username, String password) throws Exception {
        String body = mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, password)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + json.readTree(body).get("token").asText();
    }

    private static MockHttpServletRequestBuilder send(MockHttpServletRequestBuilder request, String token, String body) {
        return request.header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content(body);
    }

    @Test
    @DisplayName("keeps who did what, also after the asset is deleted, and never a password")
    void recordsTheLifeOfAnAsset() throws Exception {
        String admin = login("admin", "admin123");
        String created = mockMvc.perform(send(post("/api/v1/assets"), admin, """
                        {"name":"web-01","type":"SERVER","ipAddress":"10.9.0.1","username":"root","password":"first-secret"}
                        """))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = json.readTree(created).get("id").asText();
        String asset = "/api/v1/assets/" + id;

        mockMvc.perform(send(put(asset + "/status"), admin, "{\"status\":\"MAINTENANCE\"}")).andExpect(status().isOk());
        mockMvc.perform(send(put(asset + "/status"), admin, "{\"status\":\"MAINTENANCE\"}")).andExpect(status().isOk());
        mockMvc.perform(send(put(asset + "/ip"), admin, "{\"ipAddress\":\"10.9.0.2\"}")).andExpect(status().isOk());
        mockMvc.perform(send(put(asset + "/credentials"), admin,
                "{\"username\":\"root\",\"password\":\"second-secret\"}")).andExpect(status().isOk());
        mockMvc.perform(delete(asset).header("Authorization", admin)).andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/activity").param("assetId", id)
                        .header("Authorization", login("viewer", "viewer123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].type").value(org.hamcrest.Matchers.contains(
                        "DELETED", "CREDENTIALS_CHANGED", "ADDRESS_CHANGED", "STATUS_CHANGED", "CREATED")))
                .andExpect(jsonPath("$[*].actor", everyItem(is("admin"))))
                .andExpect(jsonPath("$[*].assetName", everyItem(is("web-01"))))
                .andExpect(jsonPath("$[2].previousValue").value("10.9.0.1"))
                .andExpect(jsonPath("$[2].newValue").value("10.9.0.2"))
                .andExpect(content().string(not(containsString("secret"))));
    }

    @Test
    @DisplayName("needs a session")
    void needsToken() throws Exception {
        mockMvc.perform(get("/api/v1/activity")).andExpect(status().isUnauthorized());
    }
}

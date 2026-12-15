package com.infratrack.infrastructure.adapter.input;

import com.infratrack.application.port.input.ManageAssetUseCase;
import com.infratrack.application.port.output.TokenGenerator;
import com.infratrack.domain.model.EncodedPassword;
import com.infratrack.domain.model.User;
import com.infratrack.domain.model.UserRole;
import com.infratrack.domain.model.Username;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doThrow;

/**
 * Runs against a real servlet container on purpose: MockMvc never performs the
 * ERROR dispatch to /error, which is where valid requests used to turn into 401.
 */
@DisplayName("API error status (secured chain, real server)")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.ANY)
@ActiveProfiles("demo")
class ApiErrorStatusTest {

    private static final String ASSETS = "/api/v1/assets";

    @Autowired
    private TestRestTemplate rest;

    @Autowired
    private TokenGenerator tokenGenerator;

    @MockitoSpyBean
    private ManageAssetUseCase manageAssetUseCase;

    @Test
    @DisplayName("validation failure returns 400 and names the field problem")
    void validationFailureIs400() {
        var response = asAdmin(HttpMethod.POST, ASSETS,
                "{\"name\":\" \",\"type\":\"SERVER\",\"ipAddress\":\"10.0.0.1\",\"username\":\"u\",\"password\":\"p\"}");

        assertError(response, HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().get("error")).isEqualTo("Name is required");
    }

    @Test
    @DisplayName("addresses that cannot be stored or used return 400 on create and update")
    void invalidAddressIs400() {
        for (String address : new String[]{"999.999.999.999", "a".repeat(41) + ".test", "a" + ".a".repeat(20_000)}) {
            assertError(asAdmin(HttpMethod.POST, ASSETS, "{\"name\":\"n\",\"type\":\"SERVER\",\"ipAddress\":\""
                    + address + "\",\"username\":\"u\",\"password\":\"p\"}"), HttpStatus.BAD_REQUEST);
            assertError(asAdmin(HttpMethod.PUT, ASSETS + "/11111111-1111-1111-1111-111111111111/ip",
                    "{\"ipAddress\":\"" + address + "\"}"), HttpStatus.BAD_REQUEST);
        }
    }

    @Test
    @DisplayName("hostnames with dots are accepted")
    void dottedHostnameIsAccepted() {
        var response = asAdmin(HttpMethod.POST, ASSETS, "{\"name\":\"n\",\"type\":\"SERVER\",\"ipAddress\":"
                + "\"db.internal.example.com\",\"username\":\"u\",\"password\":\"p\"}");

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
    }

    @Test
    @DisplayName("malformed JSON returns 400 without echoing the payload")
    void malformedJsonIs400() {
        var response = asAdmin(HttpMethod.POST, ASSETS, "{\"password\": s3cr3t");

        assertError(response, HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().get("error").toString()).doesNotContain("s3cr3t");
    }

    @Test
    @DisplayName("malformed asset id returns 400")
    void malformedIdIs400() {
        assertError(asAdmin(HttpMethod.GET, ASSETS + "/not-a-uuid", null), HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("non-numeric and negative limits return 400")
    void invalidLimitIs400() {
        String history = ASSETS + "/11111111-1111-1111-1111-111111111111/metrics/history?limit=";

        assertError(asAdmin(HttpMethod.GET, history + "abc", null), HttpStatus.BAD_REQUEST);
        assertError(asAdmin(HttpMethod.GET, history + "-1", null), HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("unknown route returns 404 and wrong method returns 405")
    void routingErrorsKeepTheirStatus() {
        assertError(asAdmin(HttpMethod.GET, "/api/v1/nope", null), HttpStatus.NOT_FOUND);
        assertError(asAdmin(HttpMethod.PUT, ASSETS, "{}"), HttpStatus.METHOD_NOT_ALLOWED);
    }

    @Test
    @DisplayName("unexpected failure returns 500 without internal details, even with ?trace=true")
    void unexpectedFailureIs500() {
        doThrow(new IllegalStateException("jdbc:internal-detail")).when(manageAssetUseCase).findAllAssets();

        var response = asAdmin(HttpMethod.GET, ASSETS + "?trace=true", null);

        assertError(response, HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(response.getBody().toString()).doesNotContain("internal-detail");
    }

    @Test
    @DisplayName("errors raised outside Spring MVC keep their status and expose no trace")
    void containerErrorKeepsStatus() {
        // StrictHttpFirewall rejects the semicolon before any controller runs.
        var response = asAdmin(HttpMethod.GET, "/api/v1/assets;x=1?trace=true", null);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).containsKey("error").doesNotContainKeys("trace", "message");
    }

    @Test
    @DisplayName("missing or invalid token still returns 401, also on unknown routes")
    void authenticationFailuresStay401() {
        assertError(call(HttpMethod.GET, ASSETS, null, null), HttpStatus.UNAUTHORIZED);
        assertError(call(HttpMethod.GET, ASSETS, null, "broken"), HttpStatus.UNAUTHORIZED);
        assertError(call(HttpMethod.GET, "/api/v1/nope", null, null), HttpStatus.UNAUTHORIZED);
        assertError(call(HttpMethod.GET, "/error", null, null), HttpStatus.UNAUTHORIZED);
    }

    private void assertError(ResponseEntity<Map> response, HttpStatus expected) {
        assertThat(response.getStatusCode()).isEqualTo(expected);
        assertThat(response.getBody()).containsOnlyKeys("error");
    }

    private ResponseEntity<Map> asAdmin(HttpMethod method, String path, String body) {
        User admin = User.create(new Username("admin"), new EncodedPassword("unused-hash"), UserRole.ADMIN);
        return call(method, path, body, tokenGenerator.generateToken(admin));
    }

    private ResponseEntity<Map> call(HttpMethod method, String path, String body, String token) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (token != null) {
            headers.setBearerAuth(token);
        }
        return rest.exchange(path, method, new HttpEntity<>(body, headers), Map.class);
    }
}

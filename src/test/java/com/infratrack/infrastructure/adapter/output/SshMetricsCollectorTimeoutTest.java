package com.infratrack.infrastructure.adapter.output;

import com.infratrack.domain.model.Asset;
import com.infratrack.domain.model.AssetType;
import com.infratrack.domain.model.Credentials;
import com.infratrack.domain.model.IpAddress;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.net.InetAddress;
import java.net.ServerSocket;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

@DisplayName("SshMetricsCollector — hosts that accept the connection and never answer")
class SshMetricsCollectorTimeoutTest {

    @Test
    @DisplayName("gives up after the timeout and counts a failure")
    void silentHostTimesOut() throws Exception {
        SimpleMeterRegistry meters = new SimpleMeterRegistry();
        try (ServerSocket silentHost = new ServerSocket(0, 5, InetAddress.getLoopbackAddress())) {
            var collector = new SshMetricsCollector(silentHost.getLocalPort(), Duration.ofMillis(500), meters);
            Asset asset = Asset.create("silent", AssetType.SERVER,
                    IpAddress.of("127.0.0.1"), Credentials.of("user", "pass"));

            assertTimeoutPreemptively(Duration.ofSeconds(10), () ->
                    assertThatThrownBy(() -> collector.collect(asset)).isInstanceOf(RuntimeException.class));
        }
        assertThat(meters.counter("infratrack.ssh.collection", "outcome", "failure").count()).isEqualTo(1);
    }
}

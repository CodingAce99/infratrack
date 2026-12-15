package com.infratrack.architecture;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Protects the dependency rule with an allow list: anything not named here is a
 * violation, so a new framework cannot slip in. Fully qualified names used without
 * an import are not detected.
 */
@DisplayName("Architecture Boundary — dependencies point inward")
class ArchitectureBoundaryTest {

    private static final Path ROOT = Path.of("src/main/java/com/infratrack");
    private static final Pattern IMPORT = Pattern.compile("^\\s*import\\s+(?:static\\s+)?([\\w.]+)");

    @ParameterizedTest(name = "{0} may only import {1}")
    @CsvSource({
            "domain,      java. com.infratrack.domain.",
            "application, java. com.infratrack.domain. com.infratrack.application. org.slf4j."
    })
    void importsOnlyAllowedPackages(String layer, String allowedPrefixes) throws IOException {
        List<String> allowed = List.of(allowedPrefixes.split(" "));
        List<String> violations = new ArrayList<>();
        int checked = 0;

        try (Stream<Path> files = Files.walk(ROOT.resolve(layer))) {
            for (Path file : files.filter(f -> f.toString().endsWith(".java")).toList()) {
                checked++;
                for (String line : Files.readAllLines(file)) {
                    Matcher matcher = IMPORT.matcher(line);
                    if (matcher.find() && allowed.stream().noneMatch(matcher.group(1)::startsWith)) {
                        violations.add(file.getFileName() + ": " + line.trim());
                    }
                }
            }
        }

        assertThat(checked).as("files checked in " + layer).isPositive();
        assertThat(violations).isEmpty();
    }
}

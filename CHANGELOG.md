# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-15

First stable release.

### Features

- Asset inventory (servers, routers, IoT devices) with a REST API and an Angular dashboard.
- CPU, memory and disk readings over SSH every minute, with history and trend charts.
- JWT login with two roles: ADMIN reads and writes, VIEWER only reads.
- SSH passwords encrypted with AES-256-GCM; user passwords hashed with BCrypt.
- Health checks, Prometheus metrics and a correlation ID in the logs.
- Swagger UI in the `dev` and `demo` profiles.
- `demo` profile with sample users, assets and readings.

### Fixed during release hardening

- Validation and server errors returned 401 and logged the user out of the dashboard.
- SSH passwords and login tokens appeared in debug logs.
- Demo users were created in every profile, including `prod`.
- The dashboard showed the oldest reading as the current one, and unreachable hosts as 0%.
- A host that accepted the SSH connection and never answered leaked one connection per cycle.

### Notes for existing installations

- `prod` needs `INFRATRACK_ADMIN_PASSWORD` the first time it starts with no users.
- `INFRATRACK_ENCRYPTION_KEY` must decode to exactly 32 bytes.
- A `prod` database created before this version keeps the demo users. Delete them.

[1.0.0]: https://github.com/CodingAce99/infratrack/releases/tag/v1.0.0

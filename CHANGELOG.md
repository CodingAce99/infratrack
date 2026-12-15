# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-12-15

Activity log. The existing endpoints do not change. The database gets one new table (`V4`).

### Added

- **Activity** page: who added, changed or deleted an asset, with the values before and after, and the interruptions and recoveries found by monitoring. It can be filtered by kind and by asset.
- **Activity** tab in the panel of each asset.
- `GET /api/v1/activity`, for any authenticated user. Credentials are never recorded.
- Sample activity in the demo.

### Changed

- Saving the same status or address again no longer publishes a domain event.
- In the demo, the sample readings of paused assets end when they were paused.

## [1.1.0] - 2026-12-15

New dashboard. The API and the database do not change.

### Added

- Summary of the fleet that also works as a filter, with the assets that need attention first.
- Search by name or address, and filter by type.
- Detail panel with the charts of the last hour: time axis, and the value of any minute in the three metrics at once, with the mouse or the arrow keys.
- A strip on each card with one mark per minute of the last 30: it shows when readings did not arrive.
- An active asset with a metric above 80% counts as needing attention.
- Loading and connection error states. Layout for tablets and phones.

### Changed

- Each asset is edited in the panel instead of inside its card.
- The dashboard requests the last 60 readings of each asset instead of 20.

### Fixed

- A rejected request, such as a duplicate address, showed the server as disconnected.
- "No assets yet" appeared for a moment while the list was loading.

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

[1.1.0]: https://github.com/CodingAce99/infratrack/releases/tag/v1.1.0
[1.0.0]: https://github.com/CodingAce99/infratrack/releases/tag/v1.0.0

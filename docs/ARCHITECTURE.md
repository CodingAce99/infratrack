# Architecture

Infratrack uses ports and adapters (hexagonal architecture). Business rules do not know about Spring, the database or SSH; those details plug in through interfaces.

## Package map

| Package | Contains | May depend on |
|---------|----------|---------------|
| `domain` | `Asset`, `User`, value objects, events | Java only |
| `application` | Use cases (`service`) and interfaces (`port`) | `domain`, SLF4J |
| `infrastructure` | REST, JPA, SSH, JWT, encryption, Spring configuration | everything |

`ArchitectureBoundaryTest` fails the build if `domain` or `application` import anything else. Beans are wired by hand in `BeanConfiguration`, which is also where each profile chooses its adapters: `dev` uses in-memory storage and simulated metrics, `demo` and `prod` use PostgreSQL and SSH.

## A request from end to end

Changing an asset's status, `PUT /api/v1/assets/{id}/status`:

1. `MdcCorrelationFilter` assigns a correlation ID, which appears in every log line of the request.
2. `JwtAuthenticationFilter` validates the token and sets the role. `SecurityConfig` requires ADMIN for writes.
3. `AssetRestController` validates the body and calls the `ManageAssetUseCase` port.
4. `AssetService` loads the asset, applies the change, saves it and publishes `AssetStatusChangedEvent`. `ActivityEventListener` receives it in the same thread and writes one line, with the user, to the activity log.
5. `JpaAssetRepository` converts the domain object to a JPA entity. `EncryptedStringConverter` encrypts the password column.
6. The controller returns `AssetResponse`, which has no password field.

Any failure ends in `GlobalExceptionHandler`, which always answers `{"error": "..."}` without internal details.

## Login

```mermaid
sequenceDiagram
    participant B as Browser
    participant C as AuthRestController
    participant S as AuthenticationService
    participant U as UserRepository
    participant F as JwtAuthenticationFilter

    B->>C: POST /auth/login
    C->>S: login(username, password)
    S->>U: findByUsername
    U-->>S: user with BCrypt hash
    S->>S: compare password, sign JWT (HS256, 1 hour)
    S-->>B: token and role
    B->>F: GET /assets with Bearer token
    F->>F: verify signature and expiry
    F-->>B: 200, or 401 / 403
```

An unknown user and a wrong password give the same error.

## Dashboard

`DashboardComponent` owns the asset list, the filters and which asset is open. `FleetReadings` polls the metrics of each asset in its own stream and shares them, so the summary, the cards and the panel never ask the API twice. Cards, charts and the summary only receive data. The rules that decide what needs attention (`asset-health.ts`) and the chart calculations (`metric-chart-scale.ts`) are plain functions, tested without Angular.

Colour is reserved for data: blue for a normal metric and for what is selected, amber above 60%, red above 80%. Status dots also differ in shape, so nothing depends on colour alone.

## Monitoring

`MetricsScheduler` runs every 60 seconds. `MonitoringService` starts one virtual thread per active asset, so a slow or broken host does not delay the others. `SshMetricsCollector` runs `top`, `free` and `df`, and the result is stored as a `MetricSnapshot`.

## Decisions

| Decision | Reason | Cost |
|----------|--------|------|
| Hexagonal architecture | Rules are tested without Spring or a database, and adapters change per profile | More classes and mapping between layers |
| Separate domain and JPA entities | The database does not shape the domain | Two mappers to maintain |
| Stateless JWT | No server-side sessions | A token cannot be revoked before it expires |
| AES-GCM for SSH passwords, BCrypt for users | SSH needs the original password; user passwords only need comparing | Losing the AES key means losing the SSH passwords |
| Virtual threads for SSH | The work is mostly waiting, and the code stays sequential | No limit on simultaneous connections yet |
| SSH instead of an agent | Nothing to install on the monitored hosts | The application holds credentials |
| Flyway with `ddl-auto: validate` | Every schema change is versioned and reviewed | One migration per change |
| Polling every 60 seconds | Readings change once a minute | Not suitable for real-time alerts |
| Own SVG charts | Three lines per asset do not justify a library | Axes and pointer handling are our code to maintain; no zoom |

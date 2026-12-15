[![CI](https://github.com/CodingAce99/infratrack/actions/workflows/ci.yml/badge.svg)](https://github.com/CodingAce99/infratrack/actions/workflows/ci.yml)

# Infratrack

**IT infrastructure inventory and monitoring system** built with Java 21, Spring Boot 3.5, and PostgreSQL 17.

Infratrack bridges the gap between physical inventory and the logical state of an IT infrastructure — providing a single source of truth for assets, credentials, and real-time health metrics.

> **Why this project?** Managing IT assets typically means scattered spreadsheets, stale CMDBs, and credentials stored in plaintext. Infratrack solves this with a clean REST API backed by encrypted storage and proactive SSH monitoring.

![Fleet overview with five assets: one that does not answer, one healthy and three paused](docs/images/dashboard.png)

![Detail panel with the CPU, memory and disk charts of one server](docs/images/detail.png)

![Activity page: changes with their author, and interruptions with their recoveries](docs/images/activity.png)

[Quick start](#quick-start) · [Five-minute demo](docs/DEMO.md) · [Architecture](docs/ARCHITECTURE.md) · [Limitations](#limitations) · [Changelog](CHANGELOG.md)

---

## Highlights

- **Hexagonal Architecture** — Domain layer with zero framework dependencies. Swappable adapters for REST, JPA, SSH, and in-memory storage.
- **SSH Monitoring** — Proactive metric collection via SSHJ. A scheduler connects to assets over SSH, extracts CPU/memory/disk metrics, and persists historical data — all parallelized with Virtual Threads.
- **Angular dashboard** — Built with Angular 19 and TypeScript. It puts the assets that need attention first, filters by condition, type and name, and opens each asset in a side panel with its charts and settings. Charts are plain SVG, without a chart library. nginx serves it and proxies the API, so there is no CORS configuration.
- **Domain Events** — Asset changes publish plain Java records through an output port after they are persisted. One listener turns them into the activity log, and the asset service does not know it exists.
- **Security by construction** — SSH credentials encrypted with AES-256-GCM at rest. API responses structurally cannot contain passwords (`AssetResponse` has no password field — not hidden, *absent*).
- **CI + Docker** — GitHub Actions runs the backend and frontend tests on every push and pull request to `main`. Multi-stage builds produce a JRE image and an nginx image. One command starts the whole system.
- **Versioned schema** — Database changes managed by Flyway migrations. Each schema change is a numbered, immutable SQL file applied incrementally, recorded in `flyway_schema_history`.
- **Three execution profiles** — `dev` (in-memory, instant feedback), `demo` (PostgreSQL + real SSH to Alpine containers), `prod` (real infrastructure).
- **Virtual Threads** — Java 21 Virtual Threads for parallel SSH collection with per-asset fault isolation.
- **Automated tests** for the domain, services, REST API, security rules and Angular dashboard, including checks that secrets never appear in responses or `toString()`.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Runtime | Java 21 LTS (Virtual Threads) |
| Framework | Spring Boot 3.5 |
| Database | PostgreSQL 17 (Docker) |
| Schema migrations | Flyway 11 |
| Encryption | AES-256-GCM via JPA AttributeConverter |
| SSH | SSHJ 0.40.0 |
| Frontend | Angular 19, TypeScript, RxJS, Karma/Jasmine |
| CI | GitHub Actions |
| Containerization | Docker, Docker Compose, multi-stage builds |
| Testing | JUnit 5, Mockito, Testcontainers, JaCoCo |
| API documentation | OpenAPI 3 with Swagger UI (`dev` and `demo`) |
| Observability | Spring Boot Actuator, Micrometer + Prometheus, structured logging with MDC |

---

## Architecture

Infratrack follows **Hexagonal Architecture** (Ports & Adapters) with two distinct data flows: asset management (HTTP-driven) and monitoring (time-driven).

The domain knows nothing about Spring, JPA, or HTTP. Value objects (`IpAddress`, `Credentials`, `AssetId`) are self-validating and immutable. Domain entities use factory methods (`Asset.create()`, `Asset.reconstitute()`) instead of public constructors.

Two dedicated mapper layers keep concerns separated: `AssetDtoMapper` translates between HTTP and the domain, while `AssetMapper` translates between the domain and JPA entities.

### Hexagonal layout

Dependencies always point inward toward the domain. Solid arrows are runtime dependencies (`uses`); dashed arrows are interface implementations (`implements`).

```mermaid
flowchart TB
    subgraph Input["📥 Input Adapters (infrastructure)"]
        REST["REST Controllers<br/>AssetRestController<br/>MetricsRestController"]
        Sched["MetricsScheduler<br/>@Scheduled"]
    end

    subgraph App["⚙️ Application Layer"]
        InPorts["Input Ports<br/>ManageAssetUseCase<br/>MonitorAssetUseCase"]
        Services["Use Case Implementations<br/>AssetService<br/>MonitoringService"]
        OutPorts["Output Ports<br/>AssetRepository<br/>MetricsCollector<br/>MetricSnapshotRepository<br/>ActivityRepository<br/>DomainEventPublisher"]
    end

    subgraph Domain["💎 Domain — Pure Java, zero framework"]
        Model["Entities & Value Objects<br/>Asset · IpAddress · Credentials<br/>MetricSnapshot · AssetId"]
        Events["Domain Events<br/>AssetEvent and its records"]
    end

    subgraph Output["📤 Output Adapters (infrastructure)"]
        JPA["JPA Adapters<br/>JpaAssetRepository<br/>JpaMetricSnapshotRepository<br/>+ AES-256-GCM converter"]
        SSH["SSH Adapter<br/>SshMetricsCollector<br/>SSHJ 0.40.0"]
        EventPub["Event Publisher<br/>SpringEventPublisher"]
    end

    REST --> InPorts
    Sched --> InPorts
    InPorts -.implemented by.-> Services
    Services --> Model
    Services --> Events
    Services --> OutPorts
    OutPorts -.implemented by.-> JPA
    OutPorts -.implemented by.-> SSH
    OutPorts -.implemented by.-> EventPub
    JPA --> Model
    SSH --> Model
    EventPub --> Events

    style REST fill:#1e3a5f,stroke:#3b82f6,color:#e4e8ee
    style Sched fill:#1e3a5f,stroke:#3b82f6,color:#e4e8ee
    style Services fill:#1e3a5f,stroke:#3b82f6,color:#e4e8ee
    style JPA fill:#1e3a5f,stroke:#3b82f6,color:#e4e8ee
    style SSH fill:#1e3a5f,stroke:#3b82f6,color:#e4e8ee
    style EventPub fill:#1e3a5f,stroke:#3b82f6,color:#e4e8ee
    style InPorts fill:#2a2f3a,stroke:#6b7280,color:#e4e8ee
    style OutPorts fill:#2a2f3a,stroke:#6b7280,color:#e4e8ee
    style Model fill:#1a4d2e,stroke:#10b981,color:#e4e8ee
    style Events fill:#1a4d2e,stroke:#10b981,color:#e4e8ee
```

### Runtime data flow

The system has two pipelines that run independently. The **write pipeline** is time-driven: every 60 seconds the scheduler fans out one Virtual Thread per active asset and persists fresh metrics. The **read pipeline** is on-demand: the browser polls the API every 60 seconds via RxJS, and nginx forwards `/api/*` to the Spring Boot backend.

```mermaid
flowchart LR
    subgraph Write["⏱️ Write pipeline — every 60s"]
        Sched["MetricsScheduler<br/>@Scheduled"]
        MonSvc["MonitoringService<br/>collectAllActive()"]
        VT(["Virtual Thread<br/>per asset"])
        SSH["SshMetricsCollector<br/>SSHJ 0.40.0"]
        Alpine[("Alpine SSH<br/>target")]
        DB[("PostgreSQL 17<br/>metrics history")]

        Sched --> MonSvc
        MonSvc --> VT
        VT --> SSH
        SSH -->|exec top, free, df| Alpine
        Alpine -->|raw text| SSH
        SSH -->|MetricSnapshot| DB
    end

    subgraph Read["🌐 Read pipeline — on demand"]
        Browser["Browser<br/>localhost:3000"]
        Nginx["nginx<br/>reverse proxy"]
        REST["MetricsRestController<br/>/api/v1/assets/{id}/metrics/history"]
        DB2[("PostgreSQL 17<br/>metrics history")]

        Browser -->|RxJS poll 60s| Nginx
        Nginx -->|/api/*| REST
        REST -->|read| DB2
        DB2 -->|JSON| REST
        REST --> Nginx
        Nginx --> Browser
    end

    style Sched fill:#1e3a5f,stroke:#3b82f6,color:#e4e8ee
    style MonSvc fill:#1e3a5f,stroke:#3b82f6,color:#e4e8ee
    style SSH fill:#1e3a5f,stroke:#3b82f6,color:#e4e8ee
    style REST fill:#1e3a5f,stroke:#3b82f6,color:#e4e8ee
    style DB fill:#1a4d2e,stroke:#10b981,color:#e4e8ee
    style DB2 fill:#1a4d2e,stroke:#10b981,color:#e4e8ee
    style Alpine fill:#1a4d2e,stroke:#10b981,color:#e4e8ee
    style VT fill:#2a2f3a,stroke:#6b7280,color:#e4e8ee
    style Nginx fill:#2a2f3a,stroke:#6b7280,color:#e4e8ee
    style Browser fill:#2a2f3a,stroke:#6b7280,color:#e4e8ee
```

**Virtual Threads**

The monitoring scheduler collects metrics from all active assets in parallel using Java 21 Virtual Threads. Each SSH connection runs in its own Virtual Thread via `Thread.startVirtualThread()` — cheap to start and with per-asset fault isolation. A single failed connection never blocks the collection of other assets.

### Domain Events

Asset changes and monitoring publish domain events through a port interface (`DomainEventPublisher`). The domain defines the events as plain Java records; an infrastructure adapter publishes them with Spring's `ApplicationEventPublisher`, synchronously and inside the application. `ActivityEventListener` consumes them and writes the activity log. Because delivery is synchronous, it runs in the thread of the request and knows which user made the change. If the log cannot be written, the change is kept and the failure goes to the application log.

| Event | Trigger | Data |
|-------|---------|------|
| `AssetCreatedEvent` | Asset added | type, address |
| `AssetStatusChangedEvent` | Status changed | previous and new status |
| `AssetAddressChangedEvent` | Address changed | previous and new address |
| `AssetCredentialsChangedEvent` | SSH credentials saved | nothing: the event never carries them |
| `AssetDeletedEvent` | Asset removed | |
| `AssetStoppedReportingEvent` | First failed collection of an active asset | |
| `AssetResumedReportingEvent` | First reading after that | time without readings |

All of them carry the asset ID, its name and a timestamp. They implement the sealed interface `AssetEvent`, so the compiler rejects a new event that the log does not handle.

### Frontend

The Angular dashboard (`frontend-angular/`) is an Angular 19 single-page application served by nginx. It connects to the backend API through nginx reverse proxy — both frontend and API are same-origin from the browser's perspective, eliminating CORS entirely. `FleetReadings` polls the metrics of each asset every 60 seconds in its own RxJS stream, so a slow asset does not delay the others, and shares them with the summary, the cards and the detail panel.

Administrators create assets in a dialog and change the status, address and SSH credentials in the **Settings** tab of the panel, where each section maps to one API endpoint. Deleting asks for confirmation. Viewers see the same data without those controls.

---

## Quick Start

Requires Docker with Compose v2 and free ports 3000, 8080, 5433 and 2222. Java is not needed for this option.

```bash
git clone https://github.com/CodingAce99/infratrack.git
cd infratrack
docker compose up -d --build
```

Open <http://localhost:3000> when `docker compose ps` shows `infratrack-app` as healthy, and log in:

| User | Password | Role |
|------|----------|------|
| `admin` | `admin123` | ADMIN: read and write |
| `viewer` | `viewer123` | VIEWER: read only |

These users exist only in the `demo` profile. The first start also loads four sample assets with 20 sample readings each. Only `web-server-01` is active: it points to the SSH container included in the stack and receives a real reading every minute.

**Encryption key.** The demo uses a fixed, public key so stored assets stay readable between restarts. To use your own, set `INFRATRACK_ENCRYPTION_KEY` (`openssl rand -base64 32`) before the **first** start and keep it: assets saved with one key cannot be read with another. `docker compose down -v` deletes the demo database and starts over.

### Development mode (no Docker)

Requires Java 21. Uses in-memory storage and simulated metrics, and the API has **no authentication**. There is no login endpoint in this profile, so use the Docker demo for the dashboard.

```bash
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
curl http://localhost:8080/api/v1/assets
```

### Tests

```bash
./mvnw clean verify                      # backend
cd frontend-angular && npm ci && npm test  # frontend, needs Chrome
```

---

## API Reference

Interactive documentation in `dev` and `demo`: <http://localhost:8080/swagger-ui.html>. It is disabled in `prod`.

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/auth/login` | Authenticate with username + password, returns a signed JWT |

```bash
curl -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "username": "admin", "password": "admin123" }'
```

Response:

```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "type": "Bearer",
  "username": "admin",
  "role": "ADMIN"
}
```

> `admin123` works only in the `demo` profile. In `prod`, the first administrator is created from
> `INFRATRACK_ADMIN_PASSWORD`.

### Asset endpoints

> **Authentication:** all `/api/v1/assets/**` endpoints require a JWT.
> Obtain one via `POST /api/v1/auth/login` (public), then send it as
> `Authorization: Bearer <token>` on subsequent requests.
> Reads (`GET`) are available to any authenticated user; writes (`POST`/`PUT`/`DELETE`)
> require the `ADMIN` role. Requests without a valid token return `401`; an authenticated
> user lacking the required role returns `403`.

All endpoints under `/api/v1/assets`:

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/` | List all assets |
| `GET` | `/{id}` | Get asset by ID |
| `POST` | `/` | Create a new asset |
| `PUT` | `/{id}/status` | Update asset status |
| `PUT` | `/{id}/credentials` | Update SSH credentials |
| `PUT` | `/{id}/ip` | Update IP address |
| `DELETE` | `/{id}` | Delete asset |

### Metrics endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/{id}/metrics` | Latest snapshot (404 if none) |
| `GET` | `/{id}/metrics/history` | Last N snapshots (default 20, `?limit=N`) |

### Activity endpoint

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/activity` | What happened, newest first (default 100, `?limit=N` up to 200). `?assetId=` returns one asset, also after it is deleted |

Available to any authenticated user. `actor` is `null` when monitoring found the event.

### Observability endpoints

> **These endpoints are public** — they are served outside the JWT security chain so that
> Prometheus scrapers, Docker healthchecks, and load-balancer probes can reach them without
> authentication. Only `health`, `info`, and `prometheus` are exposed; all other actuator
> endpoints (env, configprops, beans, heapdump, etc.) return 404.

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/actuator/health` | Aggregated health status (used by Docker healthcheck) |
| `GET` | `/actuator/health/liveness` | Liveness probe — app is running but not necessarily ready |
| `GET` | `/actuator/health/readiness` | Readiness probe — app is ready to serve traffic |
| `GET` | `/actuator/info` | Build metadata (`/actuator/info` currently returns empty JSON) |
| `GET` | `/actuator/prometheus` | Metrics in Prometheus text exposition format |

### Example: Create an asset

```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')

curl -X POST http://localhost:8080/api/v1/assets \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "backup-server-01",
    "type": "SERVER",
    "ipAddress": "192.0.2.20",
    "username": "sshuser",
    "password": "s3cr3t"
  }'
```

Response — note that `password` is never returned:

```json
{
  "id": "123e4567-e89b-12d3-a456-426614174000",
  "name": "backup-server-01",
  "type": "SERVER",
  "ipAddress": "192.0.2.20",
  "status": "ACTIVE",
  "username": "sshuser"
}
```

> `192.0.2.20` is a documentation address, so this asset will not receive metrics.

### Asset types and statuses

**Types:** `SERVER` · `ROUTER` · `IOT_DEVICE`

**Statuses:** `ACTIVE` · `INACTIVE` · `MAINTENANCE`

---

## Security Model

| Concern | Approach |
|---------|----------|
| Credentials at rest | AES-256-GCM encryption via JPA `AttributeConverter` |
| User passwords | BCrypt hashes |
| Credentials in transit | SSH to the monitored hosts. The application serves plain HTTP: outside a local demo, put it behind a reverse proxy that terminates TLS |
| SSH host keys | Not verified yet, so use it only on networks you trust |
| Credentials in API responses | `AssetResponse` structurally has no password field |
| Credentials in logs | Every type that carries a password, hash or token masks it in `toString()` |
| Key management | Environment variable (`INFRATRACK_ENCRYPTION_KEY`) |
| Authorization | Role-based: VIEWER reads, ADMIN reads and writes. Enforced by a JWT validation filter + URL rules in the SecurityFilterChain |
| Actuator endpoints | `/actuator/**` is public — excluded from JWT enforcement. Only `health`, `info`, and `prometheus` are exposed |

The encryption converter is transparent to the domain — it operates at the JPA layer, so business logic works with plain `Credentials` objects while persistence handles encryption automatically.

---

## Testing

**Backend coverage, measured in v1.0.0: 91.7% of lines and 84.8% of branches**, measured with JaCoCo. CI also runs the Angular specs and the production build.

| Layer | Strategy | Spring context |
|-------|----------|----------------|
| Domain | Pure unit tests — entities, value objects, validation | None |
| Application | Mockito-based service tests with mocked ports | None |
| REST | `@WebMvcTest` with mocked use cases | Slice |
| Security | Verify passwords never appear in responses or `toString()` | Varies |
| Persistence | Migrations, encryption at rest and queries on a real PostgreSQL (Testcontainers, skipped without Docker) | Full |
| Observability | Actuator health/metrics endpoints, MDC logging, Micrometer | Slice |
| Architecture | Allow list of imports for `domain` and `application` | None |

```bash
./mvnw clean verify                  # All tests and coverage (target/site/jacoco/index.html)
./mvnw test -Dtest=AssetServiceTest  # Specific class
```

---

## Configuration

### Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `INFRATRACK_ENCRYPTION_KEY` | prod | AES-256 key, 32 bytes, Base64-encoded. `dev` and `demo` use a public default |
| `INFRATRACK_JWT_SECRET` | prod | JWT signing key (HMAC-SHA256), at least 32 bytes. `demo` uses a public default |
| `INFRATRACK_ADMIN_PASSWORD` | prod, first start | Password of the first administrator, 12 characters minimum. Ignored once a user exists |
| `INFRATRACK_ADMIN_USERNAME` | no | Name of that administrator (default `admin`) |
| `DATABASE_URL` | prod | PostgreSQL JDBC URL |
| `DATABASE_USER` | prod | Database username |
| `DATABASE_PASSWORD` | prod | Database password |

### Profiles

| Profile | Database | SSH | Best for |
|---------|----------|-----|----------|
| `dev` | In-memory | Mock | Fast local iteration, no Docker, no authentication |
| `demo` | PostgreSQL (Docker) | Real SSH to Alpine containers | Evaluation and demos |
| `prod` | PostgreSQL (external) | Real SSHJ | Production deployment |

---

## Limitations

What 1.0 does not do yet. The first five matter before exposing it outside a local network.

- **SSH host keys are not verified.** Someone able to impersonate a host would receive its password.
- **No login rate limit**, and the response time reveals whether a user exists.
- **No TLS.** It needs a reverse proxy in front.
- **The session token is kept in `localStorage`**, without a Content Security Policy.
- **Containers run as root** and the demo opens the database and SSH ports.
- Users cannot be managed from the API or the dashboard, and passwords cannot be changed.
- The encryption key cannot be rotated.
- Readings and activity are never deleted, so those tables keep growing.
- The activity log is not an audit trail: it is written after the change and outside its transaction, so a failure in between loses the entry. It does not record logins.
- Addresses are limited to 45 characters, and all hosts use the same SSH port and password login.
- An SSH command that hangs after login has no time limit.
- Interruptions appear in the activity log, but nothing sends alerts.

---

## Roadmap

| Phase | Status | Description |
|-------|--------|-------------|
| 1 — Scaffolding | ✅ Done | Hexagonal package structure, Docker Compose, profile system |
| 2 — Asset CRUD + Encryption | ✅ Done | Full CRUD with AES-256-GCM encrypted credentials |
| 3 — DTO Layer + Domain Events | ✅ Done | Request/Response DTOs, Bean Validation, domain events |
| 4 — SSH Monitoring | ✅ Done | Metrics collection, persistence, SSH connections, REST API |
| 5 — Dashboard | ✅ Done | Angular 19 + TypeScript dashboard with full CRUD, RxJS polling and custom SVG sparklines |
| 6 — CI/CD + Docker Cutover | ✅ Done | GitHub Actions, Angular build/test pipeline, nginx frontend, full Docker Compose runtime |
| 6.5 — Flyway | ✅ Done | Versioned schema migrations replacing static schema.sql |
| 7.1 — User persistence | ✅ Done | User domain, JPA persistence, BCrypt hashing, demo users |
| 7.2 — JWT + login API | ✅ Done | Login endpoint returning signed JWT access tokens |
| 7.3 — Security filter + roles | ✅ Done | Stateless JWT validation and ADMIN/VIEWER authorization |
| 7.4 — Login UI + token storage | ✅ Done | Angular login page, token storage service, authenticated API calls |
| 7.5 — Protected routes + 401/403 UX | ✅ Done | Browser auth flow, route protection, unauthorized/forbidden states |
| 8 — Observability | ✅ Done | Spring Actuator, Micrometer metrics, structured logging with MDC |
| 9 — 1.0 Release Hardening | ✅ Done | Security fixes, demo data, coverage, documentation |
| 10 — Dashboard redesign | ✅ Done (v1.1) | Fleet overview, filters, detail panel with charts, loading and error states, responsive layout |
| 11 — Activity log | ✅ Done (v1.2) | Who changed what, interruptions and recoveries, for the fleet and per asset |
| Research — Event Streaming | Future / Separate Project Candidate | Evaluate whether Kafka belongs in Infratrack or deserves a dedicated Kafka-first project |

Infratrack 1.0 focuses on a complete infrastructure inventory and monitoring workflow. Event streaming is intentionally deferred until there is a concrete product need; Kafka may fit better as a dedicated Kafka-first project rather than an add-on to this roadmap.

---

## Project Structure

```
infratrack/
├── .github/workflows/     CI pipeline (ci.yml)
├── docker/alpine-ssh/     SSH target Dockerfile
├── Dockerfile             Multi-stage app build (JDK → JRE)
├── docker-compose.yml     Full ecosystem: postgres + ssh-target + app + frontend
│
├── src/main/java/com.infratrack/
│   ├── domain/
│   │   ├── model/             Asset family (Asset, AssetId, IpAddress, Credentials, MetricSnapshot)
│   │   │                      + User family (User, UserId, Username, EncodedPassword, UserRole)
│   │   ├── event/             AssetEvent (sealed) and its seven records
│   │   └── exception/         Domain exceptions (InvalidUsernameException, …)
│   │
│   ├── application/
│   │   ├── port/input/        ManageAssetUseCase, MonitorAssetUseCase
│   │   ├── port/output/       AssetRepository, MetricsCollector, MetricSnapshotRepository,
│   │   │                      UserRepository, PasswordEncoder
│   │   └── service/           AssetService, MonitoringService
│   │
│   └── infrastructure/
│       ├── adapter/input/     AssetRestController, MetricsRestController, MetricsScheduler
│       ├── adapter/input/dto/ Request/Response DTOs + mappers
│       ├── adapter/output/    JPA repos (incl. JpaUserRepository), SSH collector, mocks,
│       │                      event publisher, BCryptPasswordEncoderAdapter
│       ├── config/            BeanConfiguration, SchedulingConfiguration, SecurityConfig
│       ├── persistence/       JPA entities (incl. UserJpaEntity), mappers
│       └── security/          EncryptedStringConverter (AES-256-GCM),
│                              JwtAuthenticationFilter (Bearer token, populates SecurityContext),
│                              MdcCorrelationFilter (request correlation ids for structured logging),
│                              RestAuthenticationEntryPoint (401 JSON),
│                              RestAccessDeniedHandler (403 JSON)
│
├── src/main/resources/
│   ├── db/migration/          Flyway migrations (V1__initial_schema.sql, …)
│   ├── db/demo/               Demo users, loaded only by the demo profile
│   ├── application.yml        Base config (Flyway, JPA, datasource)
│   └── application-{dev,demo,prod}.yml   Profile-specific overrides
│
└── frontend-angular/
    ├── src/app/               Angular app (dashboard, assets, core services, shared presentational components)
    ├── src/main.ts            Bootstrap entry point
    ├── nginx.conf             Static serving + reverse proxy to backend (used by the Docker image)
    ├── karma.conf.js          Karma + Jasmine + ChromeHeadless (CI-friendly NoSandbox launcher)
    ├── Dockerfile             Multi-stage: Node build → nginx serve
    └── angular.json           Angular CLI workspace config
```

---

## License

[MIT](LICENSE)

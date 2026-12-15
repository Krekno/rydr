# rydr

rydr is a location-based, real-time ride-hailing platform built with **Java 21**, **Spring Boot**, **Spring Cloud**, **Kafka**, and an **Expo / React Native** mobile app.

## Current status

Implemented and live-tested:

- Authentication, refresh tokens, profiles, password changes
- Driver onboarding, verification, vehicles, online/offline status
- Rider and driver end-to-end flows with Istanbul and Edirne test data
- Fare and route estimates through OSRM
- Automatic driver matching with sequential offers and reservations
- Rider and driver trip lifecycle
- Rider STOMP notifications and driver offer events
- Textual live tracking over STOMP
- Trip history, active trip lookup, rider summary
- Ratings with driver aggregate updates
- Iyzico buyer, cards, default-card selection, automatic payment on completion
- Admin APIs for users, drivers, trips, payments, and stats
- Polished monochrome light mobile UI with lowercase `rydr` branding, custom icons, and shared form/feedback components

Still open:

- MapLibre map and map-based live tracking
- Background driver location
- Push notifications when the app is closed
- Next.js admin panel UI
- Physical-device keyboard, geolocation, and pull-to-refresh verification
- EAS development, preview, and production builds
- Production hardening: Flyway, Testcontainers, RSA key rotation, JWT hardening
- Payment refunds, 3DS, and PDF receipts

The mobile app remains **Expo Go compatible** until the map phase. MapLibre and background location will require a development build.

## Architecture

The backend is organized into independent Spring Boot services coordinated through **Netflix Eureka**, **Spring Cloud Gateway**, and **Apache Kafka**, backed by **PostgreSQL**, **Redis GEO**, and **OSRM**.

### Services

| Service | Port | Responsibility | Data / Integrations |
|---|---|---|---|
| [`discovery-service`](./discovery-service) | `8761` | Eureka service registry | — |
| [`gateway-service`](./gateway-service) | `8080` | API gateway, CORS, discovery routing, WebSocket proxy | Eureka |
| [`user-service`](./user-service) | `8000` | Auth, RSA JWT + refresh tokens, users, drivers, vehicles, internal endpoints | PostgreSQL, Kafka |
| [`rating-service`](./rating-service) | `8001` | Trip ratings, driver rating aggregates | PostgreSQL, Kafka |
| [`trip-service`](./trip-service) | `8002` | Trip lifecycle, offers/reservations, estimates, route geometry, active trip, history, outbox | PostgreSQL, Kafka, OSRM |
| [`location-service`](./location-service) | `8003` | Driver pings, nearby search, STOMP `/ws`, trip-topic ownership checks | Redis, Kafka |
| [`matching-service`](./matching-service) | `8004` | Candidate lookup and ranking for new trips | Kafka, OSRM, location-service |
| [`payment-service`](./payment-service) | `8005` | Buyer profiles, cards, default card, automatic Iyzico charging, payment reads | PostgreSQL, Kafka, Iyzico |
| [`mobile`](./mobile) | — | Rider + driver Expo app | Gateway API, STOMP |

### Infrastructure

Defined in [`compose.yaml`](./compose.yaml):

- **PostgreSQL + PostGIS** image (`postgis/postgis:16-3.4`, port `5432`). The current implementation uses relational columns plus **Redis GEO** for proximity; PostGIS is available but not used by the application yet.
- **Redis** (`redis:7-alpine`, port `6379`) for live driver locations and availability status.
- **Apache Kafka** in KRaft mode (`9092` internal, `29092` host) for trip, matching, driver-status, rating, and payment events.
- **Kafka UI** (`8085`) for topic inspection.
- **OSRM** (`5000`) for road routing, distance, duration, and route geometry.

## Getting started

### Prerequisites

- Docker + Docker Compose
- Java 21
- Node.js 20+ and npm
- Expo Go on a phone (for the current non-map app)

### 1. Environment

```bash
cp .env.example .env
```

Set at minimum:

- `INTERNAL_API_KEY` — shared by matching, location, trip, and user internal calls
- `IYZICO_API_KEY`, `IYZICO_SECRET_KEY`, `AES_ENCRYPTION_KEY` — for payment-service
- `POSTGRES_*` — database credentials

### 2. RSA keys

This is a development/demo project, so all PEM keys are tracked.

- `user-service/src/main/resources/certs/private-key.pem`
- matching `public-key.pem` files in the other services

For a production deployment, replace both keys with your own pair and rotate the committed development key.

### 3. OSRM data

The `osrm-prepare` container expects `turkey-latest.osm.pbf` in `docker/osrm/data/` on first run to build the routing graph.

### 4. Start the backend

```bash
docker compose --profile infra --profile backend up --build
```

Or use the root Gradle helper tasks. The repository includes its own wrapper:

```bash
# macOS/Linux first time only
chmod +x gradlew

# Start PostgreSQL, Redis, Kafka, Kafka UI, and OSRM
./gradlew infraUp

# Start every backend service; press Ctrl+C to stop
./gradlew runAll

# Or start infrastructure and all services in one task
./gradlew dev
```

On Windows PowerShell:

```powershell
.\gradlew.bat infraUp
.\gradlew.bat runAll
# or
.\gradlew.bat dev
```

Other root tasks:

```bash
./gradlew runService -Pservice=user-service   # one service
./gradlew testAll                             # tests for all services
./gradlew buildAll                            # build all services
./gradlew infraDown                           # stop infrastructure
```

`runAll`, `runService`, `testAll`, and `buildAll` delegate to [`scripts/run-services.js`](./scripts/run-services.js), which loads `.env` from the repository root into each child process. The runner uses only Node.js built-ins, so no extra packages are required. Individual services still have their own Gradle wrappers and can be run from their directories:

```bash
cd user-service
./gradlew bootRun
```

Key URLs:

- Gateway: `http://localhost:8080`
- Eureka: `http://localhost:8761`
- Kafka UI: `http://localhost:8085`
- OSRM: `http://localhost:5000`

### 5. Admin bootstrap

`user-service` includes an `AdminInitializer`. Set:

```text
app.admin.password=<a strong password>
```

and restart user-service to create or update the bootstrap admin. Do not promote admins with SQL.

### 6. Run the mobile app

```bash
cd mobile
npm install
npx expo start --go
```

Use `--go` while the app has no MapLibre dependency; plain `npx expo start` may prefer a development build because `expo-dev-client` is installed.

For a physical phone:

- Keep the phone and PC on the same Wi-Fi.
- Scan the Expo QR code, or open `exp://<PC-LAN-IP>:8081`.
- Allow ports `8080` (gateway) and the Metro port through Windows Firewall.
- Use different accounts for rider and driver; the backend keeps one refresh token per user.

See [`mobile/README.md`](./mobile/README.md) for mobile architecture and testing details.

## Testing

Backend, from a service directory:

```bash
./gradlew test
```

Mobile:

```bash
cd mobile
npm run typecheck
npm run lint
npm test
npx expo-doctor
```

## API documentation

HTTP endpoints, payloads, schemas, and auth requirements are documented in [`openapi.yaml`](./openapi.yaml). The document also summarizes the STOMP WebSocket connection, destinations, and internal service authentication.

## Known limitations

- No map yet; live tracking is textual.
- No background location or push notifications.
- Payment status is checked with an explicit refresh; there is no polling.
- No refunds, 3DS, or PDF receipts.
- One refresh token per user; a second login invalidates the first device after its access token expires.
- Nominatim is rate-limited to 1 request/second and requires attribution.
- One location-service replica is assumed until a STOMP relay is added.

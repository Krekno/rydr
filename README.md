# rydr

rydr is a location-based, real-time ride-hailing platform. It combines a single Expo/React Native app for riders and drivers with a distributed Spring Boot backend for authentication, trip matching, live tracking, payments, ratings, and administration.

## Overview

The project is organized as independent services behind a Spring Cloud Gateway, coordinated through Eureka and Kafka. The mobile app talks only to the gateway; backend services communicate through REST and asynchronous Kafka events.

Key parts of the system:

- **Rider app**: current-location pickup, destination search, fare estimates, live trip status, payments, and ratings.
- **Driver app**: application and verification, vehicles, online status, trip offers, trip lifecycle, rider details, and history.
- **Matching engine**: ranks nearby available drivers using Redis GEO and OSRM and sends temporary offers to drivers.
- **Realtime layer**: STOMP over WebSocket for trip updates, driver offers, and driver location.
- **Payments**: Iyzico buyer profile, stored cards, default card selection, and automatic charging when a trip completes.
- **Admin APIs and panel**: Next.js operations console for users, driver verification, trips, payments, and statistics.

## Features

### Riders

- Register, log in, refresh sessions, and update profile details
- Choose pickup and destination through a full-screen map flow with current-location, address search, and manual-coordinate fallbacks
- Preview the route polyline and view distance, duration, and fare estimates before requesting a ride
- Request a trip and receive sequential matching updates
- View assigned driver details, rating, vehicle, and phone with a call action
- Follow the route and live driver marker on the map, with distance and last-update text fallback
- Cancel eligible trips and view rider trip history
- Manage buyer profile and cards, choose a default card, and view payment status
- Create, update, and delete trip ratings

### Drivers

- Apply as a driver and view pending or verified status
- Add and remove vehicles
- Go online or offline with foreground location sharing
- Screen kept awake while online or on a trip
- Receive trip offers with countdown and pickup ETA
- Accept or reject offers and fall back to the active offer endpoint
- Mark arrival, start, and complete trips
- View rider name and phone for assigned trips
- View driver trip history

### Platform

- RSA-signed JWT authentication with access and refresh tokens
- Role-based access for riders, drivers, admins, and internal services
- Trip-topic ownership enforcement for live location subscriptions
- Driver status synchronization through Kafka
- Route calculation and geometry through OSRM
- Nearby-driver search through Redis GEO
- Automatic payment creation on trip completion
- Next.js admin panel for users, drivers, trips, payments, and stats
- OpenAPI description in [`openapi.yaml`](./openapi.yaml)

## Architecture

```mermaid
flowchart LR
  Mobile["Expo mobile app"] --> Gateway["gateway-service :8080"]
  Admin["Next.js admin panel"] --> Gateway
  Gateway --> User["user-service :8000"]
  Gateway --> Trip["trip-service :8002"]
  Gateway --> Location["location-service :8003"]
  Gateway --> Rating["rating-service :8001"]
  Gateway --> Payment["payment-service :8005"]

  Discovery["discovery-service :8761"]
  User -.-> Discovery
  Trip -.-> Discovery
  Location -.-> Discovery
  Rating -.-> Discovery
  Payment -.-> Discovery
  Gateway -.-> Discovery

  Kafka["Kafka :29092"]
  Redis["Redis GEO :6379"]
  Postgres["PostgreSQL :5432"]
  OSRM["OSRM :5000"]
  Iyzico["Iyzico API"]

  User --> Postgres
  User --> Kafka
  Trip --> Postgres
  Trip --> Kafka
  Trip --> OSRM
  Rating --> Postgres
  Rating --> Kafka
  Payment --> Postgres
  Payment --> Kafka
  Payment --> Iyzico
  Location --> Redis
  Location --> Kafka
  Matching["matching-service :8004"] --> Kafka
  Matching --> Location
  Matching --> OSRM
```

### Trip flow

1. The rider selects a pickup and destination and requests an estimate.
2. `trip-service` calculates the road route and fare through OSRM.
3. The rider creates a trip; `matching-service` consumes the trip event and ranks nearby `AVAILABLE` drivers from `location-service`.
4. `trip-service` sends sequential offers to drivers with an expiry window.
5. The driver accepts, arrives at pickup, starts, and completes the trip.
6. The rider receives STOMP trip updates and can subscribe to live driver location while the trip is active.
7. On completion, `trip-service` publishes an event and `payment-service` charges the rider's default card.
8. The rider checks payment status and rates the driver; `rating-service` publishes the rating update.

## Services

| Service | Port | Responsibility | Integrations |
|---|---:|---|---|
| [`discovery-service`](./discovery-service) | `8761` | Eureka service registry | — |
| [`gateway-service`](./gateway-service) | `8080` | API gateway, CORS, routing, WebSocket proxy | Eureka |
| [`user-service`](./user-service) | `8000` | Auth, JWT, refresh tokens, users, drivers, vehicles, internal endpoints | PostgreSQL, Kafka |
| [`rating-service`](./rating-service) | `8001` | Ratings and driver rating updates | PostgreSQL, Kafka |
| [`trip-service`](./trip-service) | `8002` | Trips, offers, estimates, route geometry, history, outbox | PostgreSQL, Kafka, OSRM, user-service |
| [`location-service`](./location-service) | `8003` | Driver pings, nearby search, STOMP `/ws`, topic ownership checks | Redis, Kafka, trip-service |
| [`matching-service`](./matching-service) | `8004` | Nearby-driver candidate lookup and ranking | Kafka, OSRM, location-service, gateway |
| [`payment-service`](./payment-service) | `8005` | Buyer profile, cards, default card, automatic charging, payment reads | PostgreSQL, Kafka, Iyzico |
| [`mobile`](./mobile) | — | Rider and driver Expo app | Gateway, STOMP |
| [`admin`](./admin) | `3000` | Next.js operations console | Gateway admin APIs |

## Tech stack

| Layer | Technologies |
|---|---|
| Backend | Java 21, Spring Boot, Spring Cloud, Spring Security, Spring Data JPA |
| Auth | RSA-signed JWT, refresh tokens, role-based access, internal API key |
| Messaging | Apache Kafka |
| Data | PostgreSQL 16 (PostGIS-enabled image), Redis GEO |
| Routing | OSRM |
| Mobile | Expo SDK 58, React Native, Expo Router, TypeScript, React Query, Axios, `@stomp/stompjs`, MapLibre React Native, OpenFreeMap |
| Admin panel | Next.js 16, React 19, TypeScript, TanStack Query |
| Geocoding | Nominatim with request throttling, debounce, cache, and attribution |
| Local infrastructure | Docker Compose, Gradle wrappers, Node.js service runner |

## Repository structure

```text
.
├── discovery-service/      Eureka server
├── gateway-service/        Spring Cloud Gateway
├── user-service/           Auth, users, drivers, vehicles
├── trip-service/           Trips, offers, estimates, history
├── location-service/       Redis GEO locations and STOMP WebSocket
├── matching-service/       Driver matching and ranking
├── rating-service/         Trip ratings
├── payment-service/        Buyer, cards, payments
├── mobile/                 Expo React Native app
├── admin/                  Next.js admin panel
├── scripts/
│   └── run-services.js     Cross-platform runner used by root Gradle tasks
├── docker/
│   ├── postgres/           Database initialization
│   └── osrm/               OSRM data directory
├── compose.yaml            Infrastructure and backend containers
├── build.gradle            Root helper tasks
├── settings.gradle
├── gradlew / gradlew.bat
├── openapi.yaml            OpenAPI HTTP contract
└── .env.example            Environment template
```

## Getting started

### Prerequisites

- Docker and Docker Compose
- Java 21
- Node.js 20+ and npm
- Git
- Android Studio / Android SDK or EAS CLI for the mobile development build
- A physical phone with the development build installed for mobile testing

### 1. Clone and configure

```bash
git clone <repository-url>
cd rydr
```

Create the local environment file:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Update at least these values in `.env`:

- `POSTGRES_USER`, `POSTGRES_PASSWORD`
- `INTERNAL_API_KEY`
- `IYZICO_API_KEY`, `IYZICO_SECRET_KEY`
- `AES_ENCRYPTION_KEY`

### 2. RSA keys

The repository includes development RSA keys so a clean clone can run locally:

- `user-service/src/main/resources/certs/private-key.pem`
- matching `public-key.pem` files in the backend services

You can override them with `RSA_PRIVATE_KEY` and `RSA_PUBLIC_KEY` environment variables.

### 3. OSRM data

The OSRM preparation container expects a Turkey extract at:

```text
docker/osrm/data/turkey-latest.osm.pbf
```

On first start it extracts, partitions, and customizes the routing graph; later starts reuse the prepared files.

### 4. Start the backend

#### Option A: root Gradle tasks

The repository includes helper tasks that start infrastructure, run services, and load the root `.env` into child processes.

macOS/Linux:

```bash
chmod +x gradlew

./gradlew infraUp       # PostgreSQL, Redis, Kafka, Kafka UI, OSRM
./gradlew runAll        # discovery-service first, then all other services
```

Windows PowerShell:

```powershell
.\gradlew.bat infraUp
.\gradlew.bat runAll
```

Or start infrastructure and all services in one task:

```bash
./gradlew dev
```

```powershell
.\gradlew.bat dev
```

Press `Ctrl+C` to stop `runAll` or `dev`.

Other root tasks:

```bash
./gradlew runService -Pservice=user-service
./gradlew testAll
./gradlew buildAll
./gradlew infraDown
```

Valid service names:

```text
discovery-service
gateway-service
user-service
rating-service
trip-service
location-service
matching-service
payment-service
```

`runAll`, `runService`, `testAll`, and `buildAll` use `scripts/run-services.js`, which requires Node.js but no extra npm packages.

#### Option B: Docker Compose

```bash
docker compose --profile infra --profile backend up --build
```

#### Option C: individual service directories

Each service has its own Gradle wrapper:

```bash
cd discovery-service
./gradlew bootRun
```

Start `discovery-service` first, then the remaining services in separate terminals.

### 5. Admin bootstrap

`user-service` contains an `AdminInitializer`. Set the admin password in the service configuration:

```text
app.admin.password=<a strong password>
```

Restart `user-service` to create or update the bootstrap admin. Admin accounts are not promoted through SQL.

### 6. Run the mobile app

MapLibre is a native module, so the app requires an Expo development build. Expo Go is not supported.

```bash
cd mobile
npm install
```

Build and install the development client once:

```bash
# Local Android development build
npx expo run:android

# Or build in the cloud and install the APK on the phone
npx eas-cli@latest build --profile development --platform android
```

Start Metro for the development build:

```bash
npx expo start --dev-client
```

On a physical phone:

- Keep the phone and computer on the same Wi-Fi network.
- Open the development build using the Expo QR code or `exp://<host>:8081` URL.
- Allow the gateway port `8080` and the Metro port through the firewall.
- Use different accounts for rider and driver; the backend keeps one refresh token per user.

The mobile app derives the gateway URL from the Expo host as `http://<dev-host>:8080`. Override it when needed:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.50:8080
EXPO_PUBLIC_WS_URL=ws://192.168.1.50:8080
# Optional, defaults to OpenFreeMap Positron
EXPO_PUBLIC_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/positron
```

See [`mobile/README.md`](./mobile/README.md) for mobile architecture, flows, and two-device testing.

### 7. Run the admin panel

The admin panel reads `NEXT_PUBLIC_API_URL` from the root `.env` file configured in step 1.

```bash
cd admin
npm install
npm run dev
```

On Windows PowerShell:

```powershell
cd admin
npm install
npm run dev
```

Open `http://localhost:3000` and sign in with the bootstrap admin account. The panel uses the gateway admin APIs for users, driver verification, trips, payments, and stats.

See [`admin/README.md`](./admin/README.md) for admin panel details.

## Configuration

Important root environment variables:

| Variable | Purpose |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD` | PostgreSQL credentials |
| `DB_HOST`, `DB_PORT` | PostgreSQL host and port |
| `DB_USER_URL`, `DB_TRIP_URL`, `DB_RATING_URL`, `DB_PAYMENT_URL` | Service database URLs |
| `REDIS_HOST`, `REDIS_PORT` | Redis connection for driver locations |
| `KAFKA_BOOTSTRAP_SERVERS` | Host-side Kafka bootstrap address |
| `KAFKA_BOOTSTRAP_SERVERS_INTERNAL` | Compose-network Kafka address |
| `INTERNAL_API_KEY` | Service-to-service authentication |
| `EUREKA_SERVER_URL` | Eureka endpoint |
| `IYZICO_API_KEY`, `IYZICO_SECRET_KEY` | Iyzico payment credentials |
| `AES_ENCRYPTION_KEY` | Buyer identity-number encryption key |
| `RSA_PRIVATE_KEY`, `RSA_PUBLIC_KEY` | Optional RSA key overrides |
| `OSRM_URL` | OSRM routing endpoint |
| `MATCHING_OFFER_TIMEOUT_SECONDS` | Driver offer expiry window |
| `MATCHING_REMATCH_DELAY_SECONDS` | Delay before rematching |
| `MATCHING_REMATCH_MAX_ATTEMPTS` | Maximum rematch attempts |
| `EXPO_PUBLIC_API_URL` | Mobile gateway URL override |
| `EXPO_PUBLIC_WS_URL` | Mobile WebSocket URL override |
| `EXPO_PUBLIC_MAP_STYLE_URL` | Mobile MapLibre style URL override |
| `NEXT_PUBLIC_API_URL` | Admin panel gateway URL override |

Key local URLs:

- Gateway: `http://localhost:8080`
- Admin panel: `http://localhost:3000`
- Eureka: `http://localhost:8761`
- Kafka UI: `http://localhost:8085`
- OSRM: `http://localhost:5000`

## Testing

### Backend

Run tests for all backend services from the repository root:

```bash
./gradlew testAll
```

Windows:

```powershell
.\gradlew.bat testAll
```

Or run one service's tests:

```bash
cd trip-service
./gradlew test
```

Build all services, including tests:

```bash
./gradlew buildAll
```

### Mobile

```bash
cd mobile
npm run typecheck
npm run lint
npm test
npx expo-doctor
```

### Admin panel

```bash
cd admin
npm run lint
npm run build
```

## API documentation

- HTTP endpoints, request/response schemas, pagination, and auth requirements are documented in [`openapi.yaml`](./openapi.yaml).
- Public authentication endpoints are `/api/auth/register`, `/api/auth/login`, and `/api/auth/refresh`.
- All other API routes require a bearer access token unless explicitly documented.
- Internal user-service routes require `X-Internal-Api-Key` or an admin bearer token.
- STOMP WebSocket endpoint: `ws://localhost:8080/ws`.

STOMP destinations:

| Destination | Purpose |
|---|---|
| `/user/queue/trips` | Private trip-state events for the authenticated rider |
| `/user/queue/offers` | Private trip offers for the authenticated driver |
| `/topic/trips/{tripId}/driver-location` | Live driver location for an authorized trip participant |
| `/app/location.ping` | Driver location update over STOMP |

# rydr mobile

Rider and driver app for rydr, built with **Expo SDK 58**, **React Native 0.88**, **TypeScript**, and **Expo Router**.

## Current status

Implemented:

- Login, register, logout, session restore, automatic token refresh
- Profile read/update, password change, country code + phone validation
- Light monochrome UI with lowercase `rydr` branding, custom icons/splash, and shared UI primitives
- Rider booking without a map:
  - current location or collapsible manual pickup
  - GPS accuracy display
  - Nominatim destination search
  - fare estimate
  - active-trip guard
- Trip matching and status:
  - STOMP trip notifications
  - assigned driver card with rating, vehicle, phone, and call action
  - textual live tracking with driver distance
  - cancel, history, deep links
- Driver flow:
  - dashboard, status, verified/pending state
  - vehicles
  - foreground location pings
  - screen kept awake while online or on a trip
  - offers with countdown, accept/reject
  - arrived/start/complete
  - rider name/phone
  - driver history
- Payments:
  - buyer profile
  - cards, default card selection
  - payment history
  - per-trip payment status with manual refresh and pull-to-refresh
- Ratings:
  - create, update, delete
  - completed-trip integration

Remaining:

- MapLibre map, route polyline, driver marker
- Background driver location
- Push notifications
- Physical-device keyboard/geolocation verification
- EAS production builds

The app is **Expo Go compatible** until MapLibre/background location are added.

## Requirements

- Node.js 20+
- npm
- Expo Go on a phone
- rydr backend running on the same network

## Setup

```bash
npm install
npx expo install --fix
npx expo-doctor
```

## Run

Until the map phase:

```bash
npx expo start --go
```

`expo-dev-client` is installed, so plain `npx expo start` may prefer a development build. `--go` forces Expo Go.

Other scripts:

```bash
npm run android
npm run ios
npm run web
npm run typecheck
npm run lint
npm test
```

## Environment

Create `mobile/.env` if the API cannot be derived from the Expo host:

```text
EXPO_PUBLIC_API_URL=http://192.168.1.50:8080
# Optional, defaults to the API host with ws://
# EXPO_PUBLIC_WS_URL=ws://192.168.1.50:8080
```

In development, the app derives the gateway URL from `Constants.expoConfig.hostUri` as `http://<dev-host>:8080`. Production/EAS builds require `EXPO_PUBLIC_API_URL`.

The WebSocket endpoint is `ws://<gateway>/ws`.

## Architecture

```text
src/
  app/                 Expo Router routes
    (auth)/            login, register
    (app)/             authenticated stack
      (tabs)/          Ride, Trips, Drive, Profile
      booking.tsx      booking + estimate
      trip/[id].tsx    trip detail, matching, lifecycle
      payment/         payments and cards
      driver/          vehicles and driver history
      rating/[tripId].tsx
  components/ui/       buttons, cards, fields, notices, back button, states, keyboard screen
  contexts/            session provider
  features/
    realtime/          STOMP provider and hooks
    trips/             APIs and React Query hooks
    location/          pings and current-location hook
    geocoding/         Nominatim client with throttle/cache
    driver/            driver APIs, offer card, assigned-driver card, pinger
    payment/           buyer/cards/payments
    ratings/           rating APIs and hooks
  lib/                 API client, errors, config, query client, geo
  services/            token storage and refresh
```

### Session

- Access token lasts 15 minutes.
- A single-flight interceptor refreshes it on `401` and retries the request.
- Refresh tokens rotate; the backend keeps one refresh token per user, so two devices should use different accounts.
- Tokens use SecureStore on native and `localStorage` on web.

### Realtime

One STOMP connection per authenticated session:

- `v12.stomp`
- Bearer token in CONNECT
- reconnect with token refresh
- `/user/queue/trips`
- `/user/queue/offers`
- `/topic/trips/{id}/driver-location`
- `/app/location.ping`

Trip topics verify that the caller is the trip customer or assigned driver.

### Geocoding

- Nominatim public API
- maximum 1 request/second
- 800 ms input debounce
- 5-minute cache
- `User-Agent: rydr/1.0`
- “© OpenStreetMap contributors”

Public Nominatim is suitable for development. For production volume, use a proxy or self-hosted instance.

### UI and theme

- Light-only monochrome palette with black/near-black actions and warm off-white backgrounds
- No decorative blue accents; green, amber, and red are reserved for status feedback
- Design tokens live in `src/theme/tokens.ts`
- Shared primitives: `Button`, `TextField`, `Card`, `Notice`, `BackButton`, `StateView`, `StatusPill`, and `KeyboardScreen`
- Branding is lowercase `rydr` across the app name, headers, icons, splash, and docs
- App icon, adaptive icon, monochrome icon, favicon, and splash assets live in `assets/images/`

## Testing with two devices

Use two different accounts. Do not use the same account on both devices.

1. Start `npx expo start --go --lan`.
2. Scan the same QR/URL on both phones.
3. Phone A: passenger account.
4. Phone B: driver account.
5. Driver goes online and grants location permission.
6. Passenger requests from a pickup near the driver.
7. Driver accepts within 20 seconds, then arrives/starts/completes.

With one phone, use the phone for one role and `npx expo start --web --port 8081` on the PC for the other.

Driver locations expire after 60 seconds if the driver app stops pinging. Keep the driver app online and in the foreground.

## Map phase

MapLibre and background location are intentionally deferred so Expo Go remains usable. Adding them requires:

- `@maplibre/maplibre-react-native`
- `expo-task-manager` for background location
- a development build via `npx expo run:*` or `eas build --profile development`

## EAS

`eas.json` contains `development`, `preview`, and `production` profiles. Production builds require `EXPO_PUBLIC_API_URL`.

## Known limitations

- No in-app map or map-based tracking yet
- No background location
- No closed-app push notifications
- Manual payment-status refresh, no polling
- No refunds/3DS/PDF receipts
- Light theme only; dark mode is intentionally disabled in `app.json`
- Web is a development preview, not a product target
- Nominatim usage must respect the public Nominatim policy

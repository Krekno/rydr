# Rydr API Reference

The API is served through Spring Cloud Gateway at `http://localhost:8080`. The gateway forwards requests to registered services and preserves their `/api/...` paths. Examples use `curl`; replace IDs and tokens with values from your environment.

## Conventions

- Send JSON with `Content-Type: application/json` for request bodies.
- Protected endpoints require `Authorization: Bearer <accessToken>`. Obtain tokens from `/api/auth/login` or `/api/auth/register`.
- IDs are UUIDs. Coordinates are decimal degrees; location distances are in kilometres.
- Validation failures and service errors use Spring's error response format; exact error bodies are not standardized by this API.
- A successful empty response is `204 No Content`. Other success codes are noted per endpoint.

## Authentication and profiles

### Register

`POST /api/auth/register` (public)

```json
{
  "firstName": "Ayla",
  "lastName": "Yilmaz",
  "email": "ayla@example.com",
  "password": "password123",
  "countryCode": "+90",
  "phoneNumber": "5551112233"
}
```

`countryCode` is an optional separate field in the form `+90` (or `+1`, `+44`, etc.). If omitted, it defaults to `+90`. `phoneNumber` must contain **7–15 digits**; spaces, dashes, dots, and parentheses are accepted. The same rule applies to profile updates and the driver profile response, which returns `countryCode` and `phoneNumber` separately.

Returns `200` with:

```json
{
  "refreshToken": "...",
  "accessToken": "..."
}
```

### Login

`POST /api/auth/login` (public)

```json
{
  "email": "ayla@example.com",
  "password": "password123"
}
```

Returns the same token response as registration:

```json
{
  "refreshToken": "...",
  "accessToken": "..."
}
```

### Refresh tokens

`POST /api/auth/refresh` (public)

```json
{
  "refreshToken": "..."
}
```

Returns a new `AuthResponse`:

```json
{
  "refreshToken": "...",
  "accessToken": "..."
}
```

### Logout

`POST /api/auth/logout` (authenticated); returns `204`.

### Get or update the current profile

- `GET /api/users/me` returns `UserDto`:

  ```json
  {
    "id": "<uuid>",
    "firstName": "Ayla",
    "lastName": "Yilmaz",
    "email": "ayla@example.com",
    "phoneNumber": "+905551112233",
    "role": "CUSTOMER"
  }
  ```
- `PUT /api/users/me` accepts the following JSON and returns the updated `UserDto`:

  ```json
  {
    "firstName": "Ayla",
    "lastName": "Yilmaz",
    "phoneNumber": "+905551112233"
  }
  ```
- `PATCH /api/users/me/password` accepts the following JSON and returns `204`.

  ```json
  {
    "currentPassword": "...",
    "newPassword": "newpassword123"
  }
  ```

  New passwords must be 8–72 characters.
- `PUT /api/auth/update` is a legacy alias for `PUT /api/users/me`. It updates names and phone only and **never** changes email or password; returns `UserDto`.

  ```json
  {
    "firstName": "Ayla",
    "lastName": "Yilmaz",
    "email": "ayla@example.com",
    "password": "password123",
    "phoneNumber": "+905551112233"
  }
  ```

## Drivers and vehicles

All `/api/drivers/me...` endpoints require authentication. Driver status values are `OFFLINE`, `AVAILABLE`, and `ON_TRIP`.

- `POST /api/drivers/apply` creates a driver application; returns `201` and a `DriverResponseDto` (see example below).
- `GET /api/drivers/me` returns the current driver's `DriverResponseDto` (see example below).
- `PATCH /api/drivers/me/status` accepts the following JSON and returns the updated driver:

  ```json
  {
    "status": "AVAILABLE"
  }
  ```
- `GET /api/drivers/{id}` returns a driver by driver UUID (see example below).
- `POST /api/drivers/me/vehicles` accepts the following JSON; returns `201` and a `VehicleDto`.

  ```json
  {
    "make": "Toyota",
    "model": "Corolla",
    "year": 2022,
    "color": "White",
    "licensePlate": "34ABC123"
  }
  ```
- `GET /api/drivers/me/vehicles` returns an array of `VehicleDto` objects in the shape shown above.
- `DELETE /api/drivers/me/vehicles/{vehicleId}` deletes a vehicle; returns `204`.

`DriverResponseDto` example:

```json
{
  "id": "<driver-uuid>",
  "userId": "<user-uuid>",
  "firstName": "Ayla",
  "lastName": "Yilmaz",
  "email": "ayla@example.com",
  "phoneNumber": "+905551112233",
  "status": "AVAILABLE",
  "ratingAverage": 4.9,
  "ratingCount": 12,
  "isVerified": true,
  "createdAt": "<timestamp>",
  "vehicles": [
    {
      "id": "<vehicle-uuid>",
      "make": "Toyota",
      "model": "Corolla",
      "year": 2022,
      "color": "White",
      "licensePlate": "34ABC123"
    }
  ]
}
```

`VehicleDto` objects have the same fields shown in the `vehicles` array.

## Driver administration

These endpoints require the `ADMIN` role.

- `GET /api/admin/drivers?verified=true|false` lists drivers; `verified` is optional.
- `PATCH /api/admin/drivers/{id}/verify?verified=true|false` updates verification. `verified` defaults to `true`.

Both return a driver object or an array of driver objects in the `DriverResponseDto` shape shown above.

## Backend administration

All `/api/admin/**` endpoints require `ROLE_ADMIN`.

- `GET /api/admin/users?page=0&size=20` lists users as a `PageResponse<UserDto>`.
- `GET /api/admin/users/{id}` returns one user.
- `GET /api/admin/trips?status=&customerId=&driverId=&page=0&size=20` lists trips with optional filters.
- `GET /api/admin/trips/{id}` returns one trip.
- `GET /api/admin/trips/stats` returns totals per trip status.
- `GET /api/admin/payments?page=0&size=20` lists payments as a `PageResponse`.
- `GET /api/admin/payments/{id}` returns one payment.
- `GET /api/admin/payments/stats` returns success/failed/pending counts and total paid amount.
- `GET /api/admin/drivers` and `PATCH /api/admin/drivers/{id}/verify` remain available for driver verification.

## Trips

All trip endpoints require authentication. Trip ownership and driver permissions are checked by the service.

- `POST /api/trip` creates a trip. Body:

  ```json
  {
    "pickupLatitude": 41.0082,
    "pickupLongitude": 28.9784,
    "destinationLatitude": 41.015,
    "destinationLongitude": 28.979
  }
  ```

  Returns `200` with a `TripResponse`:

  ```json
  {
    "id": "<trip-uuid>",
    "customerId": "<customer-uuid>",
    "driverId": "<driver-uuid>",
    "status": "REQUESTED",
    "pickupLatitude": 41.0082,
    "pickupLongitude": 28.9784,
    "destinationLatitude": 41.015,
    "destinationLongitude": 28.979,
    "fare": 0,
    "createdAt": "<timestamp>",
    "startedAt": null,
    "completedAt": null,
    "cancelledAt": null
  }
  ```
- `POST /api/trip/estimate` returns distance, duration, and fare without creating a trip. It accepts the same body as trip creation and requires `ROLE_USER` or `ROLE_DRIVER`:

  ```json
  {
    "distanceMeters": 2000.0,
    "durationSeconds": 600.0,
    "fare": 87.00,
    "currency": "TRY"
  }
  ```

- `POST /api/trip/route` returns the road geometry for the map without creating a trip. It accepts the same body as trip creation and requires `ROLE_USER` or `ROLE_DRIVER`:

  ```json
  {
    "distanceMeters": 2000.0,
    "durationSeconds": 600.0,
    "geometry": {
      "type": "LineString",
      "coordinates": [[28.9784, 41.0082], [28.979, 41.015]]
    }
  }
  ```

  Coordinates are GeoJSON `[longitude, latitude]` pairs and can be passed to MapLibre as a `LineString` source. Returns `502` if OSRM cannot calculate the route.

- `GET /api/trip/active` returns the caller's latest non-terminal trip, or `404` if there is none. Riders match `REQUESTED`, `DRIVER_ASSIGNED`, `DRIVER_ARRIVED`, and `IN_PROGRESS`; drivers match `DRIVER_ASSIGNED`, `DRIVER_ARRIVED`, and `IN_PROGRESS`.
- `GET /api/trip/{id}/rider` returns the rider summary to the **assigned driver** only; other drivers and customers get `403`:

  ```json
  {
    "id": "<customer-uuid>",
    "firstName": "Ayla",
    "lastName": "Yilmaz",
    "countryCode": "+90",
    "phoneNumber": "5551112233"
  }
  ```

- `GET /api/trip/history?page=0&size=20` returns the caller's customer trips as a `PageResponse`.
- `GET /api/trip/history/driver?page=0&size=20` returns the caller's driver trips as a `PageResponse` (requires `ROLE_DRIVER`).
- `GET /api/trip/{id}` gets a trip the caller is allowed to access.
- `POST /api/trip/arrived/{id}` marks arrival at pickup.
- `POST /api/trip/start/{id}` starts the trip.
- `POST /api/trip/cancel/{id}` cancels the trip.
- `POST /api/trip/complete/{id}` completes the trip.

A `PageResponse` has this shape:

```json
{
  "content": [],
  "page": 0,
  "size": 20,
  "totalElements": 0,
  "totalPages": 0
}
```

Drivers receive trip offers over the authenticated STOMP WebSocket at `/ws`. Send the access token in the STOMP `CONNECT` frame as `Authorization: Bearer <accessToken>`, then subscribe to `/user/queue/offers`. Offer notifications contain `offerId`, `tripId`, `driverId`, `duration` (ETA seconds), and `expiresAt`. The destination is scoped to the authenticated driver's JWT subject.

- `GET /api/trip/offers/current` returns the driver's active offer, or `404` if there is none.
- `POST /api/trip/offers/{offerId}/accept` accepts an active offer and returns the updated `TripResponse`.
- `POST /api/trip/offers/{offerId}/reject` rejects an active offer and returns `204`; the next eligible driver is offered the trip.

Each offer expires after 20 seconds by default (configurable with `MATCHING_OFFER_TIMEOUT_SECONDS`). An expired, rejected, or already-reserved driver is skipped. Accepting after expiry or responding to an inactive offer returns `409`.

Riders receive trip-state notifications on the same authenticated STOMP connection at `/ws`, subscribed to `/user/queue/trips`. Each event has `eventId`, `tripId`, `customerId`, `driverId`, `status`, and `occurredAt`; `status` is one of `DRIVER_ASSIGNED`, `NO_DRIVER_AVAILABLE`, `DRIVER_ARRIVED`, `STARTED`, `COMPLETED`, `CANCELLED`. The queue is private to the authenticated customer.

The lifecycle actions take no body and return the updated `TripResponse` in the shape shown above. `GET /api/trip/{id}` returns the same shape.

## Driver locations

- `POST /api/locations/drivers/ping` (authenticated) updates the caller's location. The `driverId` in the body must equal the JWT subject or the request returns `403`.

```json
{
  "driverId": "00000000-0000-0000-0000-000000000001",
  "latitude": 41.0082,
  "longitude": 28.9784,
  "bearing": 90,
  "speed": 25.5,
  "activeTripId": null
}
```

`bearing`, `speed`, and `activeTripId` are optional. Returns `204`.

- `GET /api/locations/drivers/nearby?lat=41.0082&lon=28.9784&radiusKm=5&limit=10` returns nearby drivers with a recent heartbeat and `AVAILABLE` status. Status changes from `/api/drivers/me/status` propagate through Kafka; `OFFLINE` removes the driver's location from the Redis index. Defaults: `radiusKm=5.0`, `limit=10`.
- `GET /api/locations/drivers/{driverId}` returns the driver's location or `404` when unavailable. A location object has this shape:

  ```json
  {
    "driverId": "<driver-uuid>",
    "latitude": 41.0082,
    "longitude": 28.9784,
    "bearing": 90,
    "speed": 25.5,
    "activeTripId": null,
    "lastSeen": "<timestamp>"
  }
  ```
- `DELETE /api/locations/drivers/{driverId}` marks the driver offline; returns `204`.

### WebSocket location updates and driver offers

The gateway proxies `/ws/**` to the location service. Connect using STOMP at `/ws` (native WebSocket or SockJS), providing the access token in the `CONNECT` frame as `Authorization: Bearer <accessToken>` (a space after the colon is allowed). Native clients should negotiate the `v12.stomp` subprotocol; `@stomp/stompjs` does this automatically. Driver clients can publish JSON to `/app/location.ping` using the same body fields as the REST ping; the `driverId` must match the token subject.

Subscribe on the same connection to:

- `/user/queue/offers` — private trip offers (driver)
- `/user/queue/trips` — private trip-state notifications (rider)
- `/topic/trips/{tripId}/driver-location` — live driver coordinates for a trip

Trip topics require ownership: when a client subscribes to `/topic/trips/{tripId}/...`, the location service verifies with the trip service that the caller is the trip's customer or assigned driver. Other users are rejected. The allow/deny decision is cached per session for 30 seconds and fails closed when the trip service is unavailable.

The broker also supports `/topic` and `/queue` destinations for location updates.

## Ratings

Rating endpoints require authentication unless noted.

- `POST /api/ratings` creates a rating for a completed trip owned by the caller. The driver profile is updated asynchronously from the `rating-changed` Kafka event. Body:

  ```json
  {
    "tripId": "<uuid>",
    "driverId": "<uuid>",
    "score": 5,
    "comment": "Great ride"
  }
  ```

  `score` must be 1–5; comment is optional and up to 1000 characters. Returns `201` and a `RatingResponse`.
- `PUT /api/ratings` updates a rating. Body:

  ```json
  {
    "ratingId": "<uuid>",
    "score": 4,
    "comment": "Updated comment"
  }
  ```

  Returns the updated rating in the same response shape as rating creation.
- `DELETE /api/ratings/{id}` deletes an authorized rating; returns `204`.
- `GET /api/ratings/customer` lists the caller's ratings.
- `GET /api/ratings/driver/{driverId}` lists a driver's ratings.
- `GET /api/ratings/driver/{driverId}/average` returns the average score as a number.
- `GET /api/ratings/{id}` returns one rating object in the shape shown below.

Rating response objects have this shape:

```json
{
  "id": "<rating-uuid>",
  "tripId": "<trip-uuid>",
  "driverId": "<driver-uuid>",
  "customerId": "<customer-uuid>",
  "score": 5,
  "comment": "Great ride",
  "createdAt": "<timestamp>"
}
```

`GET /api/ratings/{id}` returns one rating object. The customer and driver list endpoints return arrays of those objects. `/api/ratings/driver/{driverId}/average` returns a JSON number.

## Payment profile and cards

These endpoints require authentication. Payment processing integration is in progress.

- `POST /api/buyer` saves buyer details. `name`, `surname`, `identityNumber`, and `email` are required; `gsmNumber`, `registrationAddress`, `city`, and `country` are optional. Returns `BuyerResponse`.

  ```json
  {
    "name": "Ayla",
    "surname": "Yilmaz",
    "identityNumber": "12345678901",
    "email": "ayla@example.com",
    "gsmNumber": "+905551112233",
    "registrationAddress": "Istanbul",
    "city": "Istanbul",
    "country": "Turkey"
  }
  ```
- `GET /api/buyer` gets the current buyer profile.

  The buyer response has this shape:

  ```json
  {
    "id": "<buyer-uuid>",
    "name": "Ayla",
    "surname": "Yilmaz",
    "email": "ayla@example.com",
    "gsmNumber": "+905551112233",
    "city": "Istanbul",
    "country": "Turkey"
  }
  ```
- `DELETE /api/buyer` deletes the current buyer profile; returns `204`.
- `POST /api/card` adds a card. Returns `CardResponse`.

  ```json
  {
    "cardAlias": "Personal",
    "expireYear": "2030",
    "expireMonth": "12",
    "cardNumber": "0000000000000000",
    "cardHolderName": "Ayla Yilmaz"
  }
  ```
- `GET /api/card` lists the caller's cards.

  A card response has this shape:

  ```json
  {
    "id": "<card-uuid>",
    "lastFour": "1234",
    "alias": "Personal",
    "isDefault": true,
    "createdAt": "<timestamp>"
  }
  ```
- `PATCH /api/card/{cardId}/default` marks a card belonging to the caller as the default and clears the previous default. Returns the updated `CardResponse`.
- `DELETE /api/card/{cardId}` deletes a card belonging to the caller; returns `204`. Deleting the default card promotes the first remaining card.

Adding a card makes it the default automatically. Use the `PATCH` endpoint to choose a different existing card.

## Rider payments

These endpoints return the caller's own payments. Ownership is enforced against the JWT subject; another user's payment or trip returns `404`.

- `GET /api/payments/me?page=0&size=20` returns a `PageResponse<PaymentResponse>` ordered newest first.
- `GET /api/payments/{id}` returns one payment.
- `GET /api/payments/trip/{tripId}` returns the payment for a trip.

A `PaymentResponse` has this shape:

```json
{
  "id": "<payment-uuid>",
  "tripId": "<trip-uuid>",
  "passengerId": "<rider-uuid>",
  "amount": 61.36,
  "currency": "TRY",
  "iyzicoPaymentId": "39319911",
  "conversationId": "<conversation-id>",
  "status": "SUCCESS",
  "errorCode": null,
  "errorMessage": null,
  "createdAt": "<timestamp>",
  "updatedAt": "<timestamp>"
}
```

`status` is one of `PENDING`, `SUCCESS`, or `FAILED`. Payments are charged automatically when a trip is completed.

## Service-to-service endpoints

These user-service routes are protected for the `ADMIN` or `INTERNAL` role and are not included in the gateway's explicit route predicates. Call the user service directly from trusted services and send `X-Internal-Api-Key: <INTERNAL_API_KEY>` for service-to-service access.

- `GET /api/internal/users/{id}` returns a `UserDto`.
- `GET /api/internal/drivers/{id}` returns a `DriverResponseDto`.
- `PATCH /api/internal/drivers/{id}/status` accepts:

  ```json
  {
    "status": "AVAILABLE"
  }
  ```
- `POST /api/internal/drivers/{id}/ratings` accepts `{"rating":5}` (`rating` 1–5).

## Gateway and operational endpoints

- `GET /actuator/health` is exposed by individual services where enabled.
- Gateway management exposes health, info, and gateway actuator endpoints according to its Spring configuration.
- Eureka dashboard: `http://localhost:8761` when running the Compose stack.

The gateway currently defines explicit routes for user/auth, locations, trips, matching, ratings, payments, and `/ws/**`. Payment and rating services may need to be started separately; see the root README and `compose.yaml` for the current local stack.

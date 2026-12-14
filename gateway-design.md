# API Gateway Design

## Route table

| Public path | Service | Internal path | Access |
|---|---|---|---|
| GET `/api/products/**` | Product | `/products/**` | Public |
| POST, PUT, DELETE `/api/products/**` | Product | `/products/**` | Admin |
| `/api/cart/**` | Cart | `/cart/**` | JWT user |
| `/api/orders/**` | Order | `/orders/**` | JWT user |
| `/internal/**` | None | None | Never from outside |
| `/auth/login` | Gateway | Gateway | Public |
| `/health` | Gateway | Gateway health probe | Public |

## Responsibilities

The gateway owns login, JWT verification, role checks, rate limits, route selection, request IDs, access logs, upstream timeout handling, and aggregated readiness. The services own their databases and domain validation. The Order Service also verifies that an order belongs to the authenticated user, because ownership is domain authorization, not route-only authorization.

## Header policy

The gateway forwards only `Content-Type`, `Accept`, `Idempotency-Key`, and `X-Simulate-Payment`, plus `X-Request-Id`. It sets `X-User-Id` and `X-User-Role` from the verified JWT and does not accept client-supplied identity headers. Arbitrary client headers are dropped.

## Error contract

- Unknown gateway route: `404 ROUTE_NOT_FOUND`
- Path traversal attempt: `400 BAD_PATH`
- Missing or invalid authentication: `401 UNAUTHORIZED`
- Admin-only route called by a user: `403 FORBIDDEN`
- Upstream unavailable: `503 SERVICE_UNAVAILABLE`
- Upstream timeout: `504 GATEWAY_TIMEOUT`
- Degraded aggregated health: `503 DEGRADED`

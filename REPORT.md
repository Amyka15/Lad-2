# Lab Report

## Report experiment results

The live Docker break-it experiments could not be executed because Docker is not installed in the current environment. The Compose configuration and implemented health, circuit-breaker, Saga, and idempotency behavior are prepared for execution when Docker Desktop is available.

When Docker is available, record the following:

1. Stop Product Service and inspect `/health`, `/api/cart`, and `POST /api/orders`.
2. Force the Cart Service client circuit open and confirm it changes from `CLOSED` to `OPEN`, then `HALF_OPEN`.
3. Restart Product Service and confirm the circuit closes after the reset window.
4. Use `X-Simulate-Payment: fail` and verify that stock is restored.
5. Repeat `POST /api/orders` with the same `Idempotency-Key` and verify the same order ID is returned.

## Report questions

### Why use a connection pool?

A pool reuses database connections and allows concurrent operations without opening a connection for every request. Several services sharing MySQL require each service to keep a bounded connection limit; otherwise their pools can collectively exhaust MySQL's connection capacity.

### Why is client-supplied `X-User-Id` dangerous?

It allows an authenticated or unauthenticated caller to impersonate another user. Level 4 removes this header from gateway forwarding and derives `X-User-Id` only from the verified JWT.

### How can internal header forgery be prevented?

Use a shared internal authentication token or mutually authenticated TLS (mTLS) between gateway and services. Services may also verify the JWT again instead of trusting the gateway's identity header.

### Why is release safe on an uncertain reserve timeout?

The reservation and release endpoints are idempotent. Release returns the stock only if a reservation exists and was not already released, so calling it as compensation is safe even if reserve may or may not have committed.

### Why not retry `POST /orders` without an idempotency key?

A retried request can create a second PENDING order, second reserve, or second payment. An idempotency key ties retries to one user/order and makes concurrent or repeated requests replay the same result.

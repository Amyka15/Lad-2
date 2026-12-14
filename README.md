# Lad-2: Microservices Online Shop

## Run with Docker Compose

```bash
cp .env.example .env
docker compose up -d --build
docker compose ps
node tests/e2e.mjs
```

Only the API gateway is published at `http://localhost:8080`.

## Demo users

| Username | Password | Role |
|---|---|---|
| alice | alice123 | user |
| bob | bob123 | user |
| admin | admin123 | admin |

## Local ports

- Gateway: 8080
- Product: 3001
- Cart: 3002
- Order: 3003
- MySQL: 3307
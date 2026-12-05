# Pariksha Hub

Exam logistics system: fee payments, seat allocation, admit cards, answer-sheet scoring.

## Start everything

    docker compose up -d --build

Starts Postgres, Redis, RabbitMQ, S3Mock (object store), payments API, payments publisher and consumer, admit card worker and listener, allocation, scoring.

## Services

| Service | What it does |
|---|---|
| payments-api (port 3001) | Payments and gateway callbacks; writes events to an outbox |
| payments-publisher | Publishes outbox events to RabbitMQ |
| payments-consumer | Consumes payment events idempotently |
| allocation | Deterministic seat allocation; publishes `seat.allocated` |
| admitcards-listener / admitcards-worker | Turn seat events into PDF admit cards stored in the object store |
| scoring | Batch ingest (deduplicated), answer keys, rescoring |

## Run the scenarios

    cd scenarios
    npm install
    npm run scenario 1
    npm run scenario 2
    npm run scenario 4
    npm run scenario 7

Scenario 10 is covered by the scoring tests run in scenario 7.

## Docs

See `docs/solution.md`, `docs/events.md`, `docs/openapi.yaml`, `docs/operations.md`.
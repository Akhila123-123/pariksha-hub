# Events

Exchange: `events` (topic, durable). Messages are JSON, persistent, with `messageId` equal to the event `id`. Consumers must ignore an id they have already handled.

## payment.succeeded (version 1)
Producer: payments (outbox publisher). Consumer: `demo.payment-events` queue.

    { "id": "uuid", "type": "payment.succeeded", "version": 1,
      "payload": { "paymentId": "uuid", "applicantId": "string", "amountPaise": 50000 },
      "createdAt": "ISO time" }

Handling: the consumer stores `id` in `ProcessedMessage`; a duplicate is skipped.

## seat.allocated (version 1)
Producer: allocation (`npm run publish`). Consumer: admitcards-listener, queue `admitcards.seat-events`.

    { "id": "seat:<applicantId>:<centreId>", "type": "seat.allocated", "version": 1,
      "payload": { "applicantId": "string", "centreId": "string", "groundFloor": true },
      "createdAt": "ISO time" }

Handling: the listener creates a job on queue `admitcards.generate`; the worker skips applicants that already have a card.

## Queue admitcards.generate
Job: `{ "applicantId": "string", "centreId": "string" }`. Priority queue (max 10). Ack only after file and database row are saved.
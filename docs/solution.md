# ParikshaHub: solution document

This is a partial build aimed at the minimum level. It runs at demo scale and the gaps are listed below.

## Requirements derived
- A repeated or late payment callback must never charge an applicant twice.
- Allocation must be repeatable: same data, same result, whatever order rows are read in.
- A centre must never exceed its seats; ground-floor needs use ground-floor seats.
- A killed worker must not lose or duplicate admit cards.
- A re-uploaded batch must not be stored or scored twice.
- A changed mark must record the old score, new score, key version and reason.

## Conflicts and open questions
| Question | Decision |
|---|---|
| Keep ground-floor seats for those who need them, or fill every seat? | Reserve them. Other applicants do not use them, even if empty. |
| Gateway callback and status query can disagree. Which wins? | Only the callback is handled. Status query is not built. |
| A second, different payment succeeds for a paid applicant. | No second fee charge; the payment is flagged for refund. |
| One seat count per centre, or per shift? | Per centre. Shifts are not modelled yet. |
| Same batch uploaded twice. How is "same" decided? | By a SHA-256 hash of the content. |

## Architecture

```mermaid
flowchart LR
  GW[Gateway callback] --> API[payments-api]
  API --> PDB[(payments schema + outbox)]
  PDB --> PUB[payments-publisher] --> MQ{{RabbitMQ: events}}
  MQ --> CON[payments-consumer]
  AL[allocation] -->|seat.allocated| MQ
  MQ --> L[admitcards-listener] --> Q{{admitcards.generate}}
  Q --> W[admitcards-worker] --> S3[(object store)]
  W --> ADB[(admitcards schema)]
  SC[scoring] --> SDB[(scoring schema)]
```

## Boundaries
Payments, allocation, admit cards and scoring each own a Postgres schema. All schemas are in one database with one login, so this separation is by convention and is not enforced.

## Decision records
1. **RabbitMQ as broker.** Needed: acknowledgements, redelivery and priority queues. Cost: no long-term event history to rebuild from.
2. **Transactional outbox in payments.** The charge and its event are written in one transaction, so they cannot disagree. Cost: an event may be published twice.
3. **Allocation as one pure function.** Fixed sort order makes it testable and repeatable. Cost: held in memory, not tested at 9 lakh.
4. **Database keys for idempotency.** One fee charge per applicant, one seat per applicant, batch named by content hash.
5. **Acknowledge after saving.** The admit card worker acknowledges only after the file and row are saved.

## Scenarios
| Scenario | Status | What is shown | What is missing |
|---|---|---|---|
| 1 Payment callbacks | Partial | Repeated and late callbacks give one charge | Gateway timeout, status query, gateway simulator; "an hour late" is a 2 second wait |
| 2 Allocation | Partial | 300 applicants, no overfill, identical rerun, random tests | 9 lakh, scribes, shifts |
| 4 Worker killed | Partial | 1000 cards, worker killed, no gaps or duplicates | 9 lakh |
| | 7 Hub upload | Partial | Interrupted upload resumes with only missing chunks; duplicate batch stored once | Runs as a command, not over a network; no real link failure | | Partial | Duplicate batch stored once | Resuming a broken upload |
| 10 Revised key | Partial | Rescoring with recorded reasons | Normalisation, candidate view |
| 3, 5, 6, 8, 9, 11 to 18 | Not built | | |

## Known bugs and limitations
- `seat.allocated` is published directly by a command, without an outbox.
- Events published before the listener has first created its queue are lost.
- The listener acknowledges without waiting for the broker to confirm the new job, so a crash can lose it.
- The payments consumer records a message as processed before handling it.
- No back-off or dead-letter queue.
- No frontend, logins, results, notifications, objections, department delivery or tracing ID.
- Redis is started but not used by the services described here.
- Allocation and scoring are command-line tools in idle containers, not HTTP services.
- Object store files are lost if its container is recreated.

## AI use
An AI assistant (Claude) proposed the design and wrote much of the code, configuration and this document. I ran the code on my machine and checked it with unit tests, randomly generated allocation tests, the scenario runner and a worker kill test.

## Scenario runner limitation
The runner in scenarios/ depends on local installs and .env files, so it may fail on a fresh clone. Scoring can be checked with Docker: docker compose exec scoring npm test

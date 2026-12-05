# Operations

## Start, stop
    docker compose up -d --build
    docker compose ps
    docker compose down        (data is kept in the pgdata volume)

## Run the flow by hand
    docker compose exec allocation npm run seed
    docker compose exec allocation npm run allocate
    docker compose exec allocation npm run publish
    docker compose exec scoring npm test

## Kill test for the admit card worker
    docker kill pariksha-hub-admitcards-worker-1
    docker compose up -d admitcards-worker
Then check that the count in `admitcards."AdmitCard"` reaches the number of seats. Or run `npm run scenario 4` in `scenarios`.

## Measured numbers (my laptop, demo scale)
- Allocation of 300 applicants: well under a second; identical hash on every run.
- Admit cards: roughly 3 to 15 cards per second per worker (about 4 minutes for 1000 in a container). Add more workers to go faster.
- 9 lakh was NOT tested.

## Troubleshooting
- Empty reply on port 3001: the API is still starting; wait 30 seconds.
- Object store lost its bucket: `curl -X PUT http://localhost:9090/admitcards`, then restart the worker.
- Port 3001 busy: stop any local `npm run dev` (`taskkill /F /IM node.exe`).
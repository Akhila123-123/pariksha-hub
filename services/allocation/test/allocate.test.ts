import test from "node:test";
import assert from "node:assert";
import { allocate } from "../src/allocate";
import { makeData } from "../src/demo-data";

function check(seed: number, n: number) {
  const { centres, applicants } = makeData(seed, n);
  const seats = allocate(centres, applicants);

  // No centre is overfilled, and ground seats are respected.
  for (const c of centres) {
    const mine = seats.filter((s) => s.centreId === c.id);
    assert.ok(mine.length <= c.seats, `centre ${c.id} overfilled (seed ${seed})`);
    assert.ok(mine.filter((s) => s.groundFloor).length <= c.groundSeats);
  }
  // Each applicant holds at most one seat.
  assert.equal(new Set(seats.map((s) => s.applicantId)).size, seats.length);
  // Every accessibility need that got a seat got a ground-floor seat.
  const need = new Set(applicants.filter((a) => a.needsGroundFloor).map((a) => a.id));
  for (const s of seats) if (need.has(s.applicantId)) assert.ok(s.groundFloor);

  // Same data in a different order gives an identical result.
  const shuffled = [...applicants].reverse();
  assert.deepStrictEqual(allocate([...centres].reverse(), shuffled), seats);
  assert.deepStrictEqual(allocate(centres, applicants), seats);
}

test("no centre overfilled, one seat each, identical on rerun", () => check(42, 300));

test("holds across many random datasets", () => {
  for (let seed = 1; seed <= 100; seed++) check(seed, 100 + (seed % 5) * 100);
});
import test from "node:test";
import assert from "node:assert";
import fc from "fast-check";
import { allocate } from "../src/allocate";

const districts = ["D1", "D2", "D3", "D4"];

const centresArb = fc
  .array(
    fc.record({
      district: fc.constantFrom(...districts),
      seats: fc.integer({ min: 1, max: 30 }),
      ground: fc.integer({ min: 0, max: 5 }),
    }),
    { minLength: 1, maxLength: 10 }
  )
  .map((arr) =>
    arr.map((c, i) => ({
      id: `C${i}`,
      district: c.district,
      seats: c.seats,
      groundSeats: Math.min(c.ground, c.seats),
    }))
  );

const applicantsArb = fc
  .array(
    fc.record({
      prefs: fc.shuffledSubarray(districts, { minLength: 3, maxLength: 3 }),
      t: fc.integer({ min: 0, max: 1000 }),
      g: fc.boolean(),
    }),
    { maxLength: 200 }
  )
  .map((arr) =>
    arr.map((a, i) => ({
      id: `A${String(i).padStart(4, "0")}`,
      prefs: a.prefs,
      appliedAt: a.t,
      needsGroundFloor: a.g,
    }))
  );

test("random data: no centre overfilled, one seat each, order-independent", () => {
  fc.assert(
    fc.property(centresArb, applicantsArb, (centres, applicants) => {
      const seats = allocate(centres, applicants);
      for (const c of centres) {
        const mine = seats.filter((s) => s.centreId === c.id);
        assert.ok(mine.length <= c.seats);
        assert.ok(mine.filter((s) => s.groundFloor).length <= c.groundSeats);
      }
      assert.equal(new Set(seats.map((s) => s.applicantId)).size, seats.length);
      const again = allocate([...centres].reverse(), [...applicants].reverse());
      assert.deepStrictEqual(again, seats);
    }),
    { numRuns: 500 }
  );
});
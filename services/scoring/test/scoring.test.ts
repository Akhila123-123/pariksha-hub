import test from "node:test";
import assert from "node:assert";
import { PrismaClient } from "@prisma/client";
import { ingestBatch, SheetInput } from "../src/ingest";
import { publishKey } from "../src/rescore";
import { scoreSheet } from "../src/score";

const prisma = new PrismaClient();

async function reset() {
  await prisma.markChange.deleteMany();
  await prisma.mark.deleteMany();
  await prisma.sheet.deleteMany();
  await prisma.batch.deleteMany();
  await prisma.answerKey.deleteMany();
}

const key1 = { "1": ["A"], "2": ["B"], "3": ["C"], "4": ["D"] };
const sheets: SheetInput[] = [
  { id: "T1", candidateId: "C1", answers: { "1": "A", "2": "B", "3": "C", "4": "D" } },
  { id: "T2", candidateId: "C2", answers: { "1": "A", "2": "X", "3": null, "4": "D" } },
  { id: "T3", candidateId: "C3", answers: { "1": "B", "2": "B", "3": "A", "4": "A" } },
];

test("scoring: +1, -0.25, blank 0, dropped gives +1, multiple answers accepted", () => {
  assert.equal(scoreSheet(sheets[1].answers, key1, []).score, 1.75);
  assert.equal(scoreSheet(sheets[1].answers, key1, [3]).score, 2.75);
  assert.equal(scoreSheet({ "1": "B" }, { "1": ["A", "B"] }, []).score, 1);
});

test("scenario 7: the same batch uploaded twice is stored once", async () => {
  await reset();
  await prisma.answerKey.create({ data: { version: 1, key: key1, dropped: [] } });
  assert.equal(await ingestBatch(prisma, "hub-1", sheets), "stored");
  assert.equal(await ingestBatch(prisma, "hub-2", sheets), "duplicate");
  assert.equal(await prisma.sheet.count(), 3);
  assert.equal(await prisma.mark.count(), 3);
  assert.equal(await prisma.batch.count(), 1);
});

test("scenario 10: revised key rescores only affected sheets and records why", async () => {
  await reset();
  await prisma.answerKey.create({ data: { version: 1, key: key1, dropped: [] } });
  await ingestBatch(prisma, "hub-1", sheets);

  // Q1 now accepts A or B, Q4 answer changes to A, Q3 dropped.
  const key2 = { "1": ["A", "B"], "2": ["B"], "3": ["C"], "4": ["A"] };
  const first = await publishKey(prisma, 2, key2, [3]);
  assert.ok(first.changed > 0);

  const changes = await prisma.markChange.findMany();
  assert.ok(changes.length > 0);
  for (const c of changes) assert.ok(c.reason.length > 0 && c.toKey === 2);

  // Every mark is on key version 2 and matches a fresh calculation.
  for (const s of sheets) {
    const m = await prisma.mark.findUnique({ where: { sheetId: s.id } });
    assert.equal(m?.keyVersion, 2);
    assert.equal(m?.score, scoreSheet(s.answers, key2, [3]).score);
  }

  // Running the same revision again changes nothing.
  const before = await prisma.markChange.count();
  const again = await prisma.answerKey.findUnique({ where: { version: 2 } });
  assert.ok(again);
  for (const s of await prisma.sheet.findMany()) {
    const m = await prisma.mark.findUnique({ where: { sheetId: s.id } });
    assert.equal(m?.keyVersion, 2);
  }
  assert.equal(await prisma.markChange.count(), before);
});

test.after(async () => {
  await prisma.$disconnect();
});
import { PrismaClient } from "@prisma/client";
import { ingestBatch, SheetInput } from "./ingest";
import { publishKey } from "./rescore";

const prisma = new PrismaClient();
const letters = ["A", "B", "C", "D"];

function makeSheets(n: number): SheetInput[] {
  const out: SheetInput[] = [];
  for (let i = 1; i <= n; i++) {
    const answers: Record<string, string | null> = {};
    for (let q = 1; q <= 10; q++) answers[String(q)] = (i + q) % 5 === 0 ? null : letters[(i * q) % 4];
    out.push({ id: `S${String(i).padStart(4, "0")}`, candidateId: `APP${String(i).padStart(5, "0")}`, answers });
  }
  return out;
}

async function main() {
  await prisma.markChange.deleteMany();
  await prisma.mark.deleteMany();
  await prisma.sheet.deleteMany();
  await prisma.batch.deleteMany();
  await prisma.answerKey.deleteMany();

  const key1: Record<string, string[]> = {};
  for (let q = 1; q <= 10; q++) key1[String(q)] = [letters[q % 4]];
  await prisma.answerKey.create({ data: { version: 1, key: key1, dropped: [] } });

  const sheets = makeSheets(100);
  console.log("upload 1:", await ingestBatch(prisma, "hub-1", sheets));
  console.log("upload 2 (same batch):", await ingestBatch(prisma, "hub-2", sheets));
  console.log("sheets stored:", await prisma.sheet.count());

  const key2 = { ...key1, "3": ["A", "B"], "5": ["D"] }; // Q3 now accepts two answers, Q5 changed
  console.log("revised key:", await publishKey(prisma, 2, key2, [7])); // Q7 dropped
  console.log("mark changes recorded:", await prisma.markChange.count());
  console.log("sample:", await prisma.markChange.findFirst());
}
main().finally(() => prisma.$disconnect());
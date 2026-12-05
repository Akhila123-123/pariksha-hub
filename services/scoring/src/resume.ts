import { PrismaClient } from "@prisma/client";
import { batchHash, ingestBatch, SheetInput } from "./ingest";

const prisma = new PrismaClient();
const CHUNK = 10;

// Sends only the chunks the server does not have yet. failAfter simulates a dropped link.
async function upload(hubId: string, sheets: SheetInput[], failAfter = Infinity) {
  const uploadId = batchHash(sheets);
  if (await prisma.batch.findUnique({ where: { hash: uploadId } })) return "duplicate";

  const have = new Set(
    (await prisma.chunk.findMany({ where: { uploadId }, select: { index: true } })).map((c) => c.index)
  );
  const total = Math.ceil(sheets.length / CHUNK);
  let sent = 0;
  for (let index = 0; index < total; index++) {
    if (have.has(index)) continue;
    if (sent === failAfter) {
      console.log(`connection lost after ${sent} chunks`);
      return "interrupted";
    }
    const part = sheets.slice(index * CHUNK, (index + 1) * CHUNK);
    await prisma.chunk.upsert({
      where: { uploadId_index: { uploadId, index } },
      create: { uploadId, index, sheets: part },
      update: {},
    });
    sent++;
  }
  console.log(`sent ${sent} of ${total} chunks (${have.size} already received)`);

  const chunks = await prisma.chunk.findMany({ where: { uploadId }, orderBy: { index: "asc" } });
  const all = chunks.flatMap((c) => c.sheets as unknown as SheetInput[]);
  if (batchHash(all) !== uploadId) throw new Error("assembled batch does not match its hash");
  const result = await ingestBatch(prisma, hubId, all);
  await prisma.chunk.deleteMany({ where: { uploadId } });
  return result;
}

async function main() {
  await prisma.markChange.deleteMany();
  await prisma.mark.deleteMany();
  await prisma.sheet.deleteMany();
  await prisma.batch.deleteMany();
  await prisma.chunk.deleteMany();

  const sheets: SheetInput[] = Array.from({ length: 100 }, (_, i) => ({
    id: `S${String(i + 1).padStart(4, "0")}`,
    candidateId: `APP${String(i + 1).padStart(5, "0")}`,
    answers: { "1": "A" },
  }));

  console.log("attempt 1:", await upload("hub-1", sheets, 4));
  console.log("attempt 2:", await upload("hub-1", sheets));
  console.log("attempt 3:", await upload("hub-1", sheets));
  console.log("sheets stored:", await prisma.sheet.count());
}
main().finally(() => prisma.$disconnect());

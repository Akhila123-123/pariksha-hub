import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { scoreSheet } from "./score";

export type SheetInput = {
  id: string;
  candidateId: string;
  answers: Record<string, string | null>;
};

export function batchHash(sheets: SheetInput[]): string {
  const sorted = [...sheets].sort((a, b) => a.id.localeCompare(b.id));
  return createHash("sha256").update(JSON.stringify(sorted)).digest("hex");
}

// Returns "stored" the first time and "duplicate" if the same content arrives again.
export async function ingestBatch(
  prisma: PrismaClient,
  hubId: string,
  sheets: SheetInput[]
): Promise<"stored" | "duplicate"> {
  const hash = batchHash(sheets);
  const key = await prisma.answerKey.findFirst({ orderBy: { version: "desc" } });
  try {
    await prisma.$transaction(async (tx) => {
      // The primary key on Batch.hash makes a second insert fail, rolling everything back.
      await tx.batch.create({ data: { hash, hubId, sheetCount: sheets.length } });
      for (const s of sheets) {
        await tx.sheet.upsert({
          where: { id: s.id },
          create: {
            id: s.id,
            batchHash: hash,
            candidateId: s.candidateId,
            answers: s.answers,
            imageKey: `sheets/${s.id}.png`,
          },
          update: {},
        });
        if (key) {
          const r = scoreSheet(s.answers, key.key as any, key.dropped as number[]);
          await tx.mark.upsert({
            where: { sheetId: s.id },
            create: { sheetId: s.id, keyVersion: key.version, ...r },
            update: {},
          });
        }
      }
    });
    return "stored";
  } catch (e: any) {
    if (e.code === "P2002") return "duplicate";
    throw e;
  }
}
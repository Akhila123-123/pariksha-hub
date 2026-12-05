import { PrismaClient } from "@prisma/client";
import { scoreSheet } from "./score";

export async function publishKey(
  prisma: PrismaClient,
  version: number,
  key: Record<string, string[]>,
  dropped: number[]
) {
  await prisma.answerKey.create({ data: { version, key, dropped } });
  const old = await prisma.answerKey.findUnique({ where: { version: version - 1 } });
  const sheets = await prisma.sheet.findMany();
  let changed = 0;
  let unchanged = 0;

  for (const s of sheets) {
    const mark = await prisma.mark.findUnique({ where: { sheetId: s.id } });
    if (mark && mark.keyVersion === version) continue; // already rescored: safe to rerun

    const next = scoreSheet(s.answers as any, key, dropped);
    if (mark && mark.score === next.score && mark.correct === next.correct) {
      // Marks identical: just move the sheet to the new key version.
      await prisma.mark.update({ where: { sheetId: s.id }, data: { keyVersion: version } });
      unchanged++;
      continue;
    }

    const reasons: string[] = [];
    if (old) {
      const droppedNow = new Set(dropped.map(String));
      const droppedBefore = new Set((old.dropped as number[]).map(String));
      for (const q of Object.keys(key)) {
        if (droppedNow.has(q) && !droppedBefore.has(q)) reasons.push(`Q${q} dropped`);
        const before = JSON.stringify((old.key as any)[q]);
        const after = JSON.stringify(key[q]);
        if (before !== after && !droppedNow.has(q)) reasons.push(`Q${q} answer changed`);
      }
    }
    await prisma.$transaction([
      prisma.markChange.create({
        data: {
          sheetId: s.id,
          fromKey: mark?.keyVersion ?? null,
          toKey: version,
          oldScore: mark?.score ?? null,
          newScore: next.score,
          reason: reasons.join("; ") || "revised key",
        },
      }),
      prisma.mark.upsert({
        where: { sheetId: s.id },
        create: { sheetId: s.id, keyVersion: version, ...next },
        update: { keyVersion: version, ...next },
      }),
    ]);
    changed++;
  }
  return { changed, unchanged };
}
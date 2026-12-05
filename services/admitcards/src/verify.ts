import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";
import { BUCKET, s3 } from "./config";

// Usage: npm run verify 1000
const prisma = new PrismaClient();

async function main() {
  const expected = Number(process.argv[2] ?? 1000);
  const rows = await prisma.admitCard.findMany({ select: { applicantId: true, attempts: true } });
  const ids = new Set(rows.map((r) => r.applicantId));

  let files = 0;
  let token: string | undefined;
  do {
    const r = await s3.send(
      new ListObjectsV2Command({ Bucket: BUCKET, Prefix: "cards/", ContinuationToken: token })
    );
    files += r.KeyCount ?? 0;
    token = r.NextContinuationToken;
  } while (token);

  const gaps: string[] = [];
  for (let i = 1; i <= expected; i++) {
    const id = `APP${String(i).padStart(5, "0")}`;
    if (!ids.has(id)) gaps.push(id);
  }
  const retried = rows.filter((r) => r.attempts > 1).length;

  console.log(`expected ${expected}, database rows ${rows.length}, files ${files}`);
  console.log(`gaps: ${gaps.length}, cards made more than once: ${retried}`);
  const ok = gaps.length === 0 && rows.length === expected && files === expected;
  console.log(ok ? "PASS: no gaps, no duplicates" : "FAIL");
  process.exit(ok ? 0 : 1);
}
main().finally(() => prisma.$disconnect());
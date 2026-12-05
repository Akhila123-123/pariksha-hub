import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { allocate } from "./allocate";

const prisma = new PrismaClient();

async function main() {
  const centres = await prisma.centre.findMany();
  const rows = await prisma.applicant.findMany();
  const applicants = rows.map((a) => ({
    id: a.id,
    prefs: [a.pref1, a.pref2, a.pref3],
    appliedAt: a.appliedAt.getTime(),
    needsGroundFloor: a.needsGroundFloor,
  }));
  const seats = allocate(centres, applicants);

  await prisma.$transaction([
    prisma.allocation.deleteMany(),
    prisma.allocation.createMany({ data: seats }),
  ]);

  const hash = createHash("sha256").update(JSON.stringify(seats)).digest("hex").slice(0, 16);
  console.log(`allocated ${seats.length} of ${applicants.length} applicants`);
  console.log(`result hash: ${hash}`);
}
main().finally(() => prisma.$disconnect());
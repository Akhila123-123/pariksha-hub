import { PrismaClient } from "@prisma/client";
import { makeData } from "./demo-data";

const prisma = new PrismaClient();

async function main() {
  const { centres, applicants } = makeData(42, 300);
  await prisma.allocation.deleteMany();
  await prisma.applicant.deleteMany();
  await prisma.centre.deleteMany();
  await prisma.centre.createMany({ data: centres });
  await prisma.applicant.createMany({
    data: applicants.map((a) => ({
      id: a.id,
      pref1: a.prefs[0],
      pref2: a.prefs[1],
      pref3: a.prefs[2],
      appliedAt: new Date(a.appliedAt),
      needsGroundFloor: a.needsGroundFloor,
    })),
  });
  console.log(`seeded ${centres.length} centres and ${applicants.length} applicants`);
}
main().finally(() => prisma.$disconnect());
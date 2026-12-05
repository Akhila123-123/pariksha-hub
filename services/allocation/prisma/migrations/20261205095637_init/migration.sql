-- CreateTable
CREATE TABLE "Centre" (
    "id" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "seats" INTEGER NOT NULL,
    "groundSeats" INTEGER NOT NULL,

    CONSTRAINT "Centre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Applicant" (
    "id" TEXT NOT NULL,
    "pref1" TEXT NOT NULL,
    "pref2" TEXT NOT NULL,
    "pref3" TEXT NOT NULL,
    "appliedAt" TIMESTAMP(3) NOT NULL,
    "needsGroundFloor" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Applicant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Allocation" (
    "applicantId" TEXT NOT NULL,
    "centreId" TEXT NOT NULL,
    "groundFloor" BOOLEAN NOT NULL,
    "round" INTEGER NOT NULL,

    CONSTRAINT "Allocation_pkey" PRIMARY KEY ("applicantId")
);

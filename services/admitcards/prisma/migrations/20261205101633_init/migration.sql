-- CreateTable
CREATE TABLE "AdmitCard" (
    "applicantId" TEXT NOT NULL,
    "centreId" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DONE',
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdmitCard_pkey" PRIMARY KEY ("applicantId")
);

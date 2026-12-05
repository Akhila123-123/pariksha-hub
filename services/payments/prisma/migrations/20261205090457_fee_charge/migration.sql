-- CreateTable
CREATE TABLE "FeeCharge" (
    "id" TEXT NOT NULL,
    "applicantId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeeCharge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FeeCharge_applicantId_key" ON "FeeCharge"("applicantId");

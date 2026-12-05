-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "applicantId" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL DEFAULT 50000,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

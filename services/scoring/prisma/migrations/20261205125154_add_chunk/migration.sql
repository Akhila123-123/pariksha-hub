-- CreateTable
CREATE TABLE "Chunk" (
    "uploadId" TEXT NOT NULL,
    "index" INTEGER NOT NULL,
    "sheets" JSONB NOT NULL,

    CONSTRAINT "Chunk_pkey" PRIMARY KEY ("uploadId","index")
);

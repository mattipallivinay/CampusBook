CREATE TABLE "AIDocument" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "totalPages" INTEGER NOT NULL,
    "totalChunks" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIDocument_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AIDocument_ownerId_createdAt_idx" ON "AIDocument"("ownerId", "createdAt");

ALTER TABLE "AIDocument" ADD CONSTRAINT "AIDocument_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

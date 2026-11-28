CREATE TYPE "AIIndexStatus" AS ENUM ('PROCESSING', 'READY', 'FAILED');
ALTER TABLE "Resource" ADD COLUMN "aiIndexStatus" "AIIndexStatus";
ALTER TABLE "AIMessage" ADD COLUMN "sources" JSONB;
ALTER TABLE "AIDocument" ADD COLUMN "resourceId" TEXT;
CREATE UNIQUE INDEX "AIDocument_resourceId_key" ON "AIDocument"("resourceId");
ALTER TABLE "AIDocument" ADD CONSTRAINT "AIDocument_resourceId_fkey"
    FOREIGN KEY ("resourceId") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

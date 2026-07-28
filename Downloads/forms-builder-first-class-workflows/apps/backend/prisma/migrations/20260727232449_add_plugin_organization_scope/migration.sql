-- AlterTable
ALTER TABLE "plugins" ADD COLUMN     "organizationId" TEXT;

-- CreateIndex
CREATE INDEX "plugins_organizationId_idx" ON "plugins"("organizationId");

-- AddForeignKey
ALTER TABLE "plugins" ADD CONSTRAINT "plugins_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

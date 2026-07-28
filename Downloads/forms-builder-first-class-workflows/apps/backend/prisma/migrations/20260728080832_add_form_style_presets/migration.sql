-- CreateTable
CREATE TABLE "form_style_presets" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "style" JSONB NOT NULL,
    "organizationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "form_style_presets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "form_style_presets_organizationId_idx" ON "form_style_presets"("organizationId");

-- AddForeignKey
ALTER TABLE "form_style_presets" ADD CONSTRAINT "form_style_presets_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

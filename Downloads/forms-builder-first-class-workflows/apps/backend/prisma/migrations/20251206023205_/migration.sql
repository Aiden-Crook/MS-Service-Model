/*
  Warnings:

  - The `metadata` column on the `approvals` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `metadata` column on the `form_assignments` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `draftSchema` column on the `forms` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `settings` column on the `forms` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `allowedAuthTypes` column on the `forms` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `context` column on the `workflow_executions` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Changed the type of `schema` on the `form_revisions` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `data` on the `form_submissions` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `schema` on the `forms` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `schema` on the `fragments` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `config` on the `integrations` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `logs` on the `workflow_executions` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `generatedFiles` on the `workflow_executions` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- AlterTable
ALTER TABLE "approvals" DROP COLUMN "metadata",
ADD COLUMN     "metadata" JSONB;

-- AlterTable
ALTER TABLE "form_assignments" DROP COLUMN "metadata",
ADD COLUMN     "metadata" JSONB;

-- AlterTable
ALTER TABLE "form_revisions" DROP COLUMN "schema",
ADD COLUMN     "schema" JSONB NOT NULL;

-- AlterTable
ALTER TABLE "form_submissions" DROP COLUMN "data",
ADD COLUMN     "data" JSONB NOT NULL;

-- AlterTable
ALTER TABLE "forms" DROP COLUMN "schema",
ADD COLUMN     "schema" JSONB NOT NULL,
DROP COLUMN "draftSchema",
ADD COLUMN     "draftSchema" JSONB,
DROP COLUMN "settings",
ADD COLUMN     "settings" JSONB,
DROP COLUMN "allowedAuthTypes",
ADD COLUMN     "allowedAuthTypes" JSONB;

-- AlterTable
ALTER TABLE "fragments" DROP COLUMN "schema",
ADD COLUMN     "schema" JSONB NOT NULL;

-- AlterTable
ALTER TABLE "integrations" DROP COLUMN "config",
ADD COLUMN     "config" JSONB NOT NULL;

-- AlterTable
ALTER TABLE "workflow_executions" DROP COLUMN "logs",
ADD COLUMN     "logs" JSONB NOT NULL,
DROP COLUMN "generatedFiles",
ADD COLUMN     "generatedFiles" JSONB NOT NULL,
DROP COLUMN "context",
ADD COLUMN     "context" JSONB;

-- CreateTable
CREATE TABLE "form_schedules" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "name" TEXT,
    "frequency" TEXT NOT NULL,
    "cronExpression" TEXT,
    "dayOfWeek" INTEGER,
    "dayOfMonth" INTEGER,
    "time" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "lastRun" TIMESTAMP(3),
    "nextRun" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT,

    CONSTRAINT "form_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "form_schedules_formId_idx" ON "form_schedules"("formId");

-- AddForeignKey
ALTER TABLE "form_schedules" ADD CONSTRAINT "form_schedules_formId_fkey" FOREIGN KEY ("formId") REFERENCES "forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

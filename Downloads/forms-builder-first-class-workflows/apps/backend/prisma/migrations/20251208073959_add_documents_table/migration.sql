/*
  Warnings:

  - You are about to drop the column `createdAt` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `metadata` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `authorId` on the `forms` table. All the data in the column will be lost.
  - You are about to drop the column `version` on the `forms` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `images` table. All the data in the column will be lost.
  - You are about to drop the column `mimetype` on the `images` table. All the data in the column will be lost.
  - You are about to drop the column `isEnabled` on the `integrations` table. All the data in the column will be lost.
  - You are about to drop the column `config` on the `plugin_installations` table. All the data in the column will be lost.
  - You are about to drop the column `isSystem` on the `plugins` table. All the data in the column will be lost.
  - You are about to drop the column `avatar` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `trigger` on the `workflows` table. All the data in the column will be lost.
  - You are about to drop the `TenantSSOConfig` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `system_settings` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[magicLinkToken]` on the table `form_submissions` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[key]` on the table `plugins` will be added. If there are existing duplicate values, this will fail.
  - Made the column `organizationId` on table `audit_logs` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `userId` to the `folders` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userId` to the `forms` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userId` to the `fragments` table without a default value. This is not possible if the table is not empty.
  - Added the required column `mimeType` to the `images` table without a default value. This is not possible if the table is not empty.
  - Added the required column `originalName` to the `images` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userId` to the `integrations` table without a default value. This is not possible if the table is not empty.
  - Added the required column `key` to the `plugins` table without a default value. This is not possible if the table is not empty.
  - Added the required column `type` to the `plugins` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "TenantSSOConfig" DROP CONSTRAINT "TenantSSOConfig_tenantId_fkey";

-- DropForeignKey
ALTER TABLE "folders" DROP CONSTRAINT "folders_parentId_fkey";

-- DropForeignKey
ALTER TABLE "forms" DROP CONSTRAINT "forms_authorId_fkey";

-- DropIndex
DROP INDEX "audit_logs_userId_idx";

-- DropIndex
DROP INDEX "forms_authorId_idx";

-- DropIndex
DROP INDEX "plugins_name_key";

-- AlterTable
ALTER TABLE "audit_logs" ALTER COLUMN "organizationId" SET NOT NULL,
ALTER COLUMN "details" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "contents" ADD COLUMN     "publishedAt" TIMESTAMP(3),
ALTER COLUMN "content" DROP NOT NULL;

-- AlterTable
ALTER TABLE "folders" ADD COLUMN     "color" TEXT,
ADD COLUMN     "order" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "userId" TEXT NOT NULL,
ALTER COLUMN "tenantId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "form_submissions" DROP COLUMN "createdAt",
DROP COLUMN "metadata",
DROP COLUMN "updatedAt",
ADD COLUMN     "formVersionId" TEXT,
ADD COLUMN     "guestEmail" TEXT,
ADD COLUMN     "ipAddress" TEXT,
ADD COLUMN     "isTest" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "magicLinkToken" TEXT,
ADD COLUMN     "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "tokenExpires" TIMESTAMP(3),
ADD COLUMN     "userAgent" TEXT,
ADD COLUMN     "userId" TEXT,
ALTER COLUMN "status" SET DEFAULT 'SUBMITTED';

-- AlterTable
ALTER TABLE "forms" DROP COLUMN "authorId",
DROP COLUMN "version",
ADD COLUMN     "accessType" TEXT NOT NULL DEFAULT 'guest',
ADD COLUMN     "allowedAuthTypes" JSONB,
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "draftSchema" JSONB,
ADD COLUMN     "enableApprovals" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "publishedAt" TIMESTAMP(3),
ADD COLUMN     "userId" TEXT NOT NULL,
ADD COLUMN     "workflowCount" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "tenantId" DROP NOT NULL,
ALTER COLUMN "slug" DROP NOT NULL;

-- AlterTable
ALTER TABLE "fragments" ADD COLUMN     "userId" TEXT NOT NULL,
ALTER COLUMN "tenantId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "images" DROP COLUMN "createdAt",
DROP COLUMN "mimetype",
ADD COLUMN     "alt" TEXT,
ADD COLUMN     "height" INTEGER,
ADD COLUMN     "mimeType" TEXT NOT NULL,
ADD COLUMN     "originalName" TEXT NOT NULL,
ADD COLUMN     "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "width" INTEGER;

-- AlterTable
ALTER TABLE "integrations" DROP COLUMN "isEnabled",
ADD COLUMN     "userId" TEXT NOT NULL,
ALTER COLUMN "tenantId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "plugin_installations" DROP COLUMN "config",
ADD COLUMN     "settings" JSONB;

-- AlterTable
ALTER TABLE "plugins" DROP COLUMN "isSystem",
ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'custom',
ADD COLUMN     "compiledCode" TEXT,
ADD COLUMN     "isPublic" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "key" TEXT NOT NULL,
ADD COLUMN     "scriptUrl" TEXT,
ADD COLUMN     "type" TEXT NOT NULL,
ALTER COLUMN "version" SET DEFAULT '1.0.0',
ALTER COLUMN "manifest" DROP NOT NULL;

-- AlterTable
ALTER TABLE "users" DROP COLUMN "avatar",
ADD COLUMN     "department" TEXT,
ALTER COLUMN "language" SET DEFAULT 'en-US';

-- AlterTable
ALTER TABLE "workflows" DROP COLUMN "trigger",
ADD COLUMN     "triggerType" TEXT NOT NULL DEFAULT 'manual';

-- DropTable
DROP TABLE "TenantSSOConfig";

-- DropTable
DROP TABLE "system_settings";

-- CreateTable
CREATE TABLE "tenant_sso_configs" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'oidc',
    "clientId" TEXT NOT NULL,
    "clientSecret" TEXT NOT NULL,
    "issuerUrl" TEXT NOT NULL,
    "authorizationUrl" TEXT,
    "tokenUrl" TEXT,
    "userInfoUrl" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_sso_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "mimeType" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "tenantId" TEXT,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_images" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "imageId" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "content_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_backups" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,

    CONSTRAINT "form_backups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backup_schedules" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "dayOfWeek" INTEGER,
    "dayOfMonth" INTEGER,
    "time" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "lastRun" TIMESTAMP(3),
    "nextRun" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "backup_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_schedules" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "name" TEXT,
    "frequency" TEXT NOT NULL,
    "cronExpression" TEXT,
    "data" JSONB,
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

-- CreateTable
CREATE TABLE "form_revisions" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "schema" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,
    "comment" TEXT,

    CONSTRAINT "form_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_sources" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "integrationId" TEXT,
    "config" JSONB,
    "entities" JSONB,
    "tenantId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "data_sources_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenant_sso_configs_tenantId_key" ON "tenant_sso_configs"("tenantId");

-- CreateIndex
CREATE INDEX "documents_tenantId_idx" ON "documents"("tenantId");

-- CreateIndex
CREATE INDEX "documents_userId_idx" ON "documents"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "content_images_contentId_imageId_key" ON "content_images"("contentId", "imageId");

-- CreateIndex
CREATE UNIQUE INDEX "backup_schedules_formId_key" ON "backup_schedules"("formId");

-- CreateIndex
CREATE INDEX "form_schedules_formId_idx" ON "form_schedules"("formId");

-- CreateIndex
CREATE INDEX "data_sources_tenantId_idx" ON "data_sources"("tenantId");

-- CreateIndex
CREATE INDEX "data_sources_integrationId_idx" ON "data_sources"("integrationId");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- CreateIndex
CREATE INDEX "contents_published_idx" ON "contents"("published");

-- CreateIndex
CREATE INDEX "folders_userId_idx" ON "folders"("userId");

-- CreateIndex
CREATE INDEX "folders_parentId_idx" ON "folders"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "form_submissions_magicLinkToken_key" ON "form_submissions"("magicLinkToken");

-- CreateIndex
CREATE INDEX "form_submissions_userId_idx" ON "form_submissions"("userId");

-- CreateIndex
CREATE INDEX "form_submissions_status_idx" ON "form_submissions"("status");

-- CreateIndex
CREATE INDEX "forms_userId_idx" ON "forms"("userId");

-- CreateIndex
CREATE INDEX "forms_folderId_idx" ON "forms"("folderId");

-- CreateIndex
CREATE INDEX "forms_deletedAt_idx" ON "forms"("deletedAt");

-- CreateIndex
CREATE INDEX "fragments_userId_idx" ON "fragments"("userId");

-- CreateIndex
CREATE INDEX "integrations_userId_idx" ON "integrations"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "plugins_key_key" ON "plugins"("key");

-- CreateIndex
CREATE INDEX "tenant_members_tenantId_idx" ON "tenant_members"("tenantId");

-- AddForeignKey
ALTER TABLE "tenant_sso_configs" ADD CONSTRAINT "tenant_sso_configs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_images" ADD CONSTRAINT "content_images_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_images" ADD CONSTRAINT "content_images_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "images"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folders" ADD CONSTRAINT "folders_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folders" ADD CONSTRAINT "folders_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "forms" ADD CONSTRAINT "forms_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_backups" ADD CONSTRAINT "form_backups_formId_fkey" FOREIGN KEY ("formId") REFERENCES "forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "backup_schedules" ADD CONSTRAINT "backup_schedules_formId_fkey" FOREIGN KEY ("formId") REFERENCES "forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_schedules" ADD CONSTRAINT "form_schedules_formId_fkey" FOREIGN KEY ("formId") REFERENCES "forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_revisions" ADD CONSTRAINT "form_revisions_formId_fkey" FOREIGN KEY ("formId") REFERENCES "forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_revisions" ADD CONSTRAINT "form_revisions_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_submissions" ADD CONSTRAINT "form_submissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fragments" ADD CONSTRAINT "fragments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integrations" ADD CONSTRAINT "integrations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_sources" ADD CONSTRAINT "data_sources_integrationId_fkey" FOREIGN KEY ("integrationId") REFERENCES "integrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_sources" ADD CONSTRAINT "data_sources_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

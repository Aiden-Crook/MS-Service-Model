/*
  Warnings:

  - The `details` column on the `audit_logs` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - You are about to drop the column `publishedAt` on the `contents` table. All the data in the column will be lost.
  - You are about to drop the column `color` on the `folders` table. All the data in the column will be lost.
  - You are about to drop the column `order` on the `folders` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `folders` table. All the data in the column will be lost.
  - You are about to drop the column `formVersionId` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `guestEmail` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `ipAddress` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `isTest` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `magicLinkToken` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `submittedAt` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `tokenExpires` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `userAgent` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `form_submissions` table. All the data in the column will be lost.
  - You are about to drop the column `accessType` on the `forms` table. All the data in the column will be lost.
  - You are about to drop the column `allowedAuthTypes` on the `forms` table. All the data in the column will be lost.
  - You are about to drop the column `deletedAt` on the `forms` table. All the data in the column will be lost.
  - You are about to drop the column `draftSchema` on the `forms` table. All the data in the column will be lost.
  - You are about to drop the column `enableApprovals` on the `forms` table. All the data in the column will be lost.
  - You are about to drop the column `publishedAt` on the `forms` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `forms` table. All the data in the column will be lost.
  - You are about to drop the column `workflowCount` on the `forms` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `fragments` table. All the data in the column will be lost.
  - You are about to drop the column `alt` on the `images` table. All the data in the column will be lost.
  - You are about to drop the column `height` on the `images` table. All the data in the column will be lost.
  - You are about to drop the column `mimeType` on the `images` table. All the data in the column will be lost.
  - You are about to drop the column `originalName` on the `images` table. All the data in the column will be lost.
  - You are about to drop the column `uploadedAt` on the `images` table. All the data in the column will be lost.
  - You are about to drop the column `width` on the `images` table. All the data in the column will be lost.
  - You are about to drop the column `userId` on the `integrations` table. All the data in the column will be lost.
  - You are about to drop the column `settings` on the `plugin_installations` table. All the data in the column will be lost.
  - You are about to drop the column `compiledCode` on the `plugins` table. All the data in the column will be lost.
  - You are about to drop the column `isPublic` on the `plugins` table. All the data in the column will be lost.
  - You are about to drop the column `isVerified` on the `plugins` table. All the data in the column will be lost.
  - You are about to drop the column `key` on the `plugins` table. All the data in the column will be lost.
  - You are about to drop the column `scriptUrl` on the `plugins` table. All the data in the column will be lost.
  - You are about to drop the column `type` on the `plugins` table. All the data in the column will be lost.
  - You are about to drop the column `department` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `triggerType` on the `workflows` table. All the data in the column will be lost.
  - You are about to drop the `backup_schedules` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `content_images` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `form_backups` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `form_revisions` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `form_schedules` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `tenant_sso_configs` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[name]` on the table `plugins` will be added. If there are existing duplicate values, this will fail.
  - Made the column `content` on table `contents` required. This step will fail if there are existing NULL values in that column.
  - Made the column `tenantId` on table `folders` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `updatedAt` to the `form_submissions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `authorId` to the `forms` table without a default value. This is not possible if the table is not empty.
  - Made the column `tenantId` on table `forms` required. This step will fail if there are existing NULL values in that column.
  - Made the column `slug` on table `forms` required. This step will fail if there are existing NULL values in that column.
  - Made the column `tenantId` on table `fragments` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `mimetype` to the `images` table without a default value. This is not possible if the table is not empty.
  - Made the column `tenantId` on table `integrations` required. This step will fail if there are existing NULL values in that column.
  - Made the column `manifest` on table `plugins` required. This step will fail if there are existing NULL values in that column.
  - Added the required column `trigger` to the `workflows` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "backup_schedules" DROP CONSTRAINT "backup_schedules_formId_fkey";

-- DropForeignKey
ALTER TABLE "content_images" DROP CONSTRAINT "content_images_contentId_fkey";

-- DropForeignKey
ALTER TABLE "content_images" DROP CONSTRAINT "content_images_imageId_fkey";

-- DropForeignKey
ALTER TABLE "folders" DROP CONSTRAINT "folders_parentId_fkey";

-- DropForeignKey
ALTER TABLE "folders" DROP CONSTRAINT "folders_userId_fkey";

-- DropForeignKey
ALTER TABLE "form_backups" DROP CONSTRAINT "form_backups_formId_fkey";

-- DropForeignKey
ALTER TABLE "form_revisions" DROP CONSTRAINT "form_revisions_createdBy_fkey";

-- DropForeignKey
ALTER TABLE "form_revisions" DROP CONSTRAINT "form_revisions_formId_fkey";

-- DropForeignKey
ALTER TABLE "form_schedules" DROP CONSTRAINT "form_schedules_formId_fkey";

-- DropForeignKey
ALTER TABLE "form_submissions" DROP CONSTRAINT "form_submissions_userId_fkey";

-- DropForeignKey
ALTER TABLE "forms" DROP CONSTRAINT "forms_userId_fkey";

-- DropForeignKey
ALTER TABLE "fragments" DROP CONSTRAINT "fragments_userId_fkey";

-- DropForeignKey
ALTER TABLE "integrations" DROP CONSTRAINT "integrations_userId_fkey";

-- DropForeignKey
ALTER TABLE "tenant_sso_configs" DROP CONSTRAINT "tenant_sso_configs_tenantId_fkey";

-- DropIndex
DROP INDEX "audit_logs_createdAt_idx";

-- DropIndex
DROP INDEX "contents_published_idx";

-- DropIndex
DROP INDEX "folders_parentId_idx";

-- DropIndex
DROP INDEX "folders_userId_idx";

-- DropIndex
DROP INDEX "form_submissions_magicLinkToken_key";

-- DropIndex
DROP INDEX "form_submissions_status_idx";

-- DropIndex
DROP INDEX "form_submissions_userId_idx";

-- DropIndex
DROP INDEX "forms_deletedAt_idx";

-- DropIndex
DROP INDEX "forms_folderId_idx";

-- DropIndex
DROP INDEX "forms_userId_idx";

-- DropIndex
DROP INDEX "fragments_userId_idx";

-- DropIndex
DROP INDEX "integrations_userId_idx";

-- DropIndex
DROP INDEX "plugins_key_key";

-- DropIndex
DROP INDEX "tenant_members_tenantId_idx";

-- AlterTable
ALTER TABLE "audit_logs" DROP COLUMN "details",
ADD COLUMN     "details" JSONB,
ALTER COLUMN "organizationId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "contents" DROP COLUMN "publishedAt",
ALTER COLUMN "content" SET NOT NULL;

-- AlterTable
ALTER TABLE "folders" DROP COLUMN "color",
DROP COLUMN "order",
DROP COLUMN "userId",
ALTER COLUMN "tenantId" SET NOT NULL;

-- AlterTable
ALTER TABLE "form_submissions" DROP COLUMN "formVersionId",
DROP COLUMN "guestEmail",
DROP COLUMN "ipAddress",
DROP COLUMN "isTest",
DROP COLUMN "magicLinkToken",
DROP COLUMN "submittedAt",
DROP COLUMN "tokenExpires",
DROP COLUMN "userAgent",
DROP COLUMN "userId",
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "status" SET DEFAULT 'submitted';

-- AlterTable
ALTER TABLE "forms" DROP COLUMN "accessType",
DROP COLUMN "allowedAuthTypes",
DROP COLUMN "deletedAt",
DROP COLUMN "draftSchema",
DROP COLUMN "enableApprovals",
DROP COLUMN "publishedAt",
DROP COLUMN "userId",
DROP COLUMN "workflowCount",
ADD COLUMN     "authorId" TEXT NOT NULL,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1,
ALTER COLUMN "tenantId" SET NOT NULL,
ALTER COLUMN "slug" SET NOT NULL;

-- AlterTable
ALTER TABLE "fragments" DROP COLUMN "userId",
ALTER COLUMN "tenantId" SET NOT NULL;

-- AlterTable
ALTER TABLE "images" DROP COLUMN "alt",
DROP COLUMN "height",
DROP COLUMN "mimeType",
DROP COLUMN "originalName",
DROP COLUMN "uploadedAt",
DROP COLUMN "width",
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "mimetype" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "integrations" DROP COLUMN "userId",
ADD COLUMN     "isEnabled" BOOLEAN NOT NULL DEFAULT true,
ALTER COLUMN "tenantId" SET NOT NULL;

-- AlterTable
ALTER TABLE "plugin_installations" DROP COLUMN "settings",
ADD COLUMN     "config" JSONB;

-- AlterTable
ALTER TABLE "plugins" DROP COLUMN "compiledCode",
DROP COLUMN "isPublic",
DROP COLUMN "isVerified",
DROP COLUMN "key",
DROP COLUMN "scriptUrl",
DROP COLUMN "type",
ADD COLUMN     "isSystem" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "version" DROP DEFAULT,
ALTER COLUMN "manifest" SET NOT NULL;

-- AlterTable
ALTER TABLE "users" DROP COLUMN "department",
ADD COLUMN     "avatar" TEXT,
ALTER COLUMN "language" SET DEFAULT 'en';

-- AlterTable
ALTER TABLE "workflows" DROP COLUMN "triggerType",
ADD COLUMN     "trigger" TEXT NOT NULL;

-- DropTable
DROP TABLE "backup_schedules";

-- DropTable
DROP TABLE "content_images";

-- DropTable
DROP TABLE "form_backups";

-- DropTable
DROP TABLE "form_revisions";

-- DropTable
DROP TABLE "form_schedules";

-- DropTable
DROP TABLE "tenant_sso_configs";

-- CreateTable
CREATE TABLE "TenantSSOConfig" (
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

    CONSTRAINT "TenantSSOConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "allowPublicRegistration" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TenantSSOConfig_tenantId_key" ON "TenantSSOConfig"("tenantId");

-- CreateIndex
CREATE INDEX "audit_logs_userId_idx" ON "audit_logs"("userId");

-- CreateIndex
CREATE INDEX "forms_authorId_idx" ON "forms"("authorId");

-- CreateIndex
CREATE UNIQUE INDEX "plugins_name_key" ON "plugins"("name");

-- AddForeignKey
ALTER TABLE "TenantSSOConfig" ADD CONSTRAINT "TenantSSOConfig_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "forms" ADD CONSTRAINT "forms_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folders" ADD CONSTRAINT "folders_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

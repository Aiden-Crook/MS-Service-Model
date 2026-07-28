/*
  Warnings:

  - You are about to drop the `portfolio_images` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `portfolios` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "portfolio_images" DROP CONSTRAINT "portfolio_images_imageId_fkey";

-- DropForeignKey
ALTER TABLE "portfolio_images" DROP CONSTRAINT "portfolio_images_portfolioId_fkey";

-- DropForeignKey
ALTER TABLE "portfolios" DROP CONSTRAINT "portfolios_tenantId_fkey";

-- DropTable
DROP TABLE "portfolio_images";

-- DropTable
DROP TABLE "portfolios";

-- CreateTable
CREATE TABLE "form_comments" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "position" JSONB,
    "elementId" TEXT,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "form_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_comment_replies" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_comment_replies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "form_comments_formId_idx" ON "form_comments"("formId");

-- CreateIndex
CREATE INDEX "form_comment_replies_commentId_idx" ON "form_comment_replies"("commentId");

-- AddForeignKey
ALTER TABLE "form_comments" ADD CONSTRAINT "form_comments_formId_fkey" FOREIGN KEY ("formId") REFERENCES "forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_comments" ADD CONSTRAINT "form_comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_comment_replies" ADD CONSTRAINT "form_comment_replies_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "form_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_comment_replies" ADD CONSTRAINT "form_comment_replies_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

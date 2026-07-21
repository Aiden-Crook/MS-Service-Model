-- Add composite indexes for better query performance

-- Form composite index for frequently queried combinations
CREATE INDEX "forms_tenantId_userId_deletedAt_idx" ON "forms"("tenantId", "userId", "deletedAt");

-- FormSubmission composite index for status and date filtering
CREATE INDEX "form_submissions_formId_status_submittedAt_idx" ON "form_submissions"("formId", "status", "submittedAt");

-- Approval composite index for submission and status queries
CREATE INDEX "approvals_submissionId_status_idx" ON "approvals"("submissionId", "status");

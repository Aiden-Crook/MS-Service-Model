# Approval Workflows Documentation

This document outlines the architecture, configuration, and usage of Approval Workflows within the Form Builder application.

## 1. Overview

Approval Workflows allow forms to require manual review before being considered "Complete". This feature supports:
- **Page-level Approval**: Pausing a form submission after a specific page until approved.
- **Workflow Action Approval**: Explicitly adding a "Start Approval" action within a workflow logic chain.
- **Decision Handling**: Approvers can "Approve" or "Reject" submissions via a secure link.
- **Workflow Resumption**: Automated workflows resume execution based on the approval decision.

## 2. Architecture

The approval system is built on a state-based workflow engine backed by a relational database (Prisma/Postgres or SQLite).

### 2.1 Data Models

*   **`FormSubmission`**: Represents the user's data.
    *   Status values: `SUBMITTED`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`.
*   **`WorkflowExecution`**: Tracks the running instance of a workflow.
    *   Status values: `SUCCESS`, `FAILED`, `PARTIAL`, `WAITING`.
    *   `currentStepId`: Stores the ID of the action where the workflow is paused.
    *   `context`: JSON storage for workflow variables (preserved across pauses).
*   **`Approval`**: Represents a specific request for approval.
    *   `token`: Unique, secure token for email links.
    *   `status`: `PENDING`, `APPROVED`, `REJECTED`.

### 2.2 Service Layer (`WorkflowService`)

The backend service handles the complex logic of pausing and resuming workflows:
1.  **Execution**: Iterates through workflow actions recursively.
2.  **Pausing**: When a `start_approval` action is encountered:
    *   An `Approval` record is created.
    *   The `WorkflowExecution` status is set to `WAITING`.
    *   The current execution context (variables, files) is serialized and saved.
    *   Execution stops.
3.  **Resumption**: When a decision is made via the API (`/approvals/:token/decide`):
    *   The `Approval` status is updated.
    *   The `WorkflowExecution` context is reloaded.
    *   Variables `approval_{stepId}_status` and `approval_{stepId}_comment` are injected.
    *   Execution resumes from the *next* action in the chain.

## 3. Configuration

### 3.1 Page-Level Approval (Simple)

For simple use cases where a form simply needs "signing off":

1.  Open the **Form Builder**.
2.  Select the **Page** you want to gate.
3.  Open the **Properties Panel** and click the **Approval (Shield Icon)** tab.
4.  Toggle **Require Approval** to `ON`.
5.  Select the **Workflow** that contains the notification/approval logic.
    *   *Note: The selected workflow must handle the "Approval Request" trigger or be compatible.*

### 3.2 Workflow Builder (Advanced)

For complex logic (e.g., "If Value > $1000, ask Manager, else auto-approve"):

1.  Open the **Workflow** tab.
2.  Drag a **Logic & Flow** -> **Start Approval** action into your workflow.
3.  **Configure the Action**:
    *   **Approver Email**: Who receives the request (can be a static email or a variable like `{{manager_email}}`).
    *   **Step Name**: A label for the approval step (e.g., "Finance Review").
4.  **Handle the Result**:
    *   The workflow effectively "stops" at this node.
    *   Add subsequent actions (e.g., "Send Email") after this node. They will only run *after* approval is granted.
    *   *Tip: Use a Condition node immediately after to check `{{last_approval_status}}` equals `APPROVED` if you want to handle rejections differently.*

## 4. User Experience

### 4.1 Submitter
*   Submits the form.
*   If the form enters an approval state, they see a "Pending Approval" message (if configured) or simply a success message.
*   They do *not* see the subsequent steps of the workflow until they happen.

### 4.2 Approver
1.  Receives an email with a link (e.g., `https://app.com/approval/{token}`).
2.  Clicks the link to view the **Approval Decision Page**.
3.  Reviews the submission summary.
4.  Enters optional **Comments**.
5.  Clicks **Approve** or **Reject**.

## 5. API Reference

### `POST /api/v1/approvals/:token/decide`
Submits a decision for a pending approval.

**Payload:**
```json
{
  "status": "APPROVED", // or "REJECTED"
  "comments": "Looks good to me."
}
```

**Response:**
```json
{
  "success": true,
  "workflowResumed": true
}
```

## 6. Troubleshooting

*   **Workflow stuck in `WAITING`**: Check if the Approval email was sent. If using a development environment without email, check the database `approvals` table for the `token` and manually construct the URL.
*   **Variables missing after resume**: Ensure variables were properly defined in the `context` before the approval step.
*   **Emails not sending**: Verify `nodemailer` configuration in the backend environment variables (`SMTP_HOST`, `SMTP_USER`, etc.).

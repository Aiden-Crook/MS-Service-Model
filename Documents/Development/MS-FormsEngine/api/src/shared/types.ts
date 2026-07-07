// Dataverse entity interfaces for all fp_* platform tables.
// Column names use the fp_ prefix as stored in Dataverse.
// Optional fields reflect that OData select clauses may omit columns.

export interface FpFormDefinition {
  fp_formdefinitionid?: string;
  fp_title: string;
  fp_schemajson: string;        // JSON string of FormDefinition
  fp_status: 1 | 2 | 3;        // 1=draft, 2=active, 3=archived
  fp_ownerid?: string;
  createdon?: string;
  modifiedon?: string;
}

export interface FpFormVersion {
  fp_formversionid?: string;
  fp_formdefinitionid: string;  // FK
  fp_versionnumber: number;
  fp_schemajson: string;
  fp_publishedat?: string;
}

export interface FpFormDraft {
  fp_formdraftid?: string;
  fp_formdefinitionid: string;  // FK
  fp_assignedto: string;        // AAD user OID
  fp_currentpageindex: number;
  fp_valuesjson: string;        // JSON blob of FormValues
  fp_lastsavedat?: string;
  fp_expiresat?: string;
  fp_status: 1 | 2 | 3;        // 1=active, 2=abandoned, 3=promoted
}

export interface FpFormSubmission {
  fp_formsubmissionid?: string;
  fp_formversionid: string;     // FK — pins schema at submit time
  fp_submittedby?: string | null; // AAD user OID (null for anonymous)
  fp_submittedat?: string;
  fp_valuesjson: string;
  fp_status: 1 | 2 | 3 | 4;   // 1=received, 2=processing, 3=complete, 4=rejected
}

export interface FpWorkflowInstance {
  fp_workflowinstanceid?: string;
  fp_workflowtemplateid: string;
  fp_triggerid?: string;
  fp_contextjson: string;       // variable bag JSON
  fp_status: 1 | 2 | 3 | 4;   // 1=running, 2=suspended, 3=complete, 4=failed
  fp_startedat?: string;
  fp_endedat?: string;
}

export interface FpTenantConfig {
  fp_tenantconfigid?: string;
  fp_tenantid: string;          // AAD tenant GUID
  fp_enginebaseurl: string;
  fp_licensetier: 1 | 2 | 3;   // 1=trial, 2=standard, 3=enterprise
  fp_featureflagsjson?: string;
}

export interface FpApprovalRequest {
  fp_approvalrequestid?: string;
  fp_workflowinstanceid: string;
  fp_formsubmissionid: string;
  fp_requestedby?: string;
  fp_requestedat?: string;
  fp_outcome?: "approved" | "rejected" | "timedOut";
  fp_comment?: string;
  fp_status: 1 | 2 | 3;           // 1=pending, 2=completed, 3=expired
}

export interface FpNodeExecution {
  fp_nodeexecutionid?: string;
  fp_workflowinstanceid: string;
  fp_nodeid: string;
  fp_nodetype: string;
  fp_status: 1 | 2 | 3;          // 1=running, 2=complete, 3=failed
  fp_startedat?: string;
  fp_endedat?: string;
  fp_outputjson?: string;
}

// Service Bus message payload sent when a form is submitted.
export interface WorkflowTriggerMessage {
  tenantId: string;
  formDefinitionId: string;
  formSubmissionId: string;
  submittedBy: string | null;
  submittedAt: string;
  valuesJson: string;
}

// Workflow node graph — stored as fp_workflowtemplate.fp_graphjson in Dataverse,
// or read from api/workflowTemplates/<id>.json in local dev.

export interface WorkflowGraph {
  startNodeId: string;
  nodes: Record<string, WorkflowNode>;
}

export type WorkflowNode =
  | SendEmailNode
  | SendTeamsMessageNode
  | ConditionNode
  | DelayNode
  | ApprovalNode;

interface BaseNode {
  id: string;
  type: "sendEmail" | "sendTeamsMessage" | "condition" | "delay" | "approval";
  next?: string;
}

export interface SendEmailNode extends BaseNode {
  type: "sendEmail";
  config: { to: string; subject: string; body: string };
}

export interface SendTeamsMessageNode extends BaseNode {
  type: "sendTeamsMessage";
  config: { teamId: string; channelId: string; message: string };
}

export interface ConditionNode extends BaseNode {
  type: "condition";
  config: { expression: string };
  branches: { true: string; false: string };
}

export interface DelayNode extends BaseNode {
  type: "delay";
  config: { durationSeconds: number };
}

export interface ApprovalNode extends BaseNode {
  type: "approval";
  config: {
    teamId: string;
    channelId: string;
    title: string;
    description: string;
    timeoutSeconds: number;
  };
  branches: {
    approved: string;
    rejected: string;
    timedOut: string;
  };
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  graph: WorkflowGraph;
}

export interface StoredFormMeta {
  id: string;
  title: string;
}

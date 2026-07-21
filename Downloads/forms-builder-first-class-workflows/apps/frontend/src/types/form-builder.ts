// Form Builder Types and Interfaces

export interface FormSchema {
  id: string;
  name: string;
  description?: string;
  version: string;
  pages: FormPage[];
  variables: FormVariable[];
  workflows: FormWorkflow[];
  settings: FormSettings;
  translations?: FormTranslation;
  createdAt: string;
  updatedAt: string;
}

export interface FormTranslation {
  [langCode: string]: {
    [fieldId: string]: {
      label?: string;
      placeholder?: string;
      helpText?: string;
      options?: Record<string, string>; // value -> label mapping
    }
  }
}

export interface FormPage {
  id: string;
  name: string;
  title: string;
  description?: string;
  order: number;
  sections: FormSection[];
  navigation?: PageNavigation;
  conditions?: FormCondition[];
  hidden?: boolean;
  approval?: PageApprovalConfig;
  createdAt?: string;
  updatedAt?: string;
}

export interface PageApprovalConfig {
  enabled: boolean;
  workflowId?: string; // Auto-managed hidden workflow that gates this page (internal, do not edit directly)
  approverEmail?: string; // Static email or {{variable}} template
  stepName?: string;
  enableNotification?: boolean; // Whether to email the approver
  waitMode?: 'live' | 'async'; // 'live': submitter waits on-page and polls; 'async': submitter is emailed a resume link
}

export interface FormSection {
  id: string;
  name: string;
  title: string;
  description?: string;
  order: number;
  columns: FormColumn[];
  layout: SectionLayout;
  conditions?: FormCondition[];
  repeatable?: RepeatableConfig;
  repeatConfig?: RepeatableSectionConfig;
  showTitle?: boolean;
  createdAt?: string;
  updatedAt?: string;
  titleAlignment?: 'left' | 'center' | 'right';
}

export interface RepeatableSectionConfig {
  enabled: boolean;
  minInstances: number;
  maxInstances: number;
  addButtonText: string;
  removeButtonText: string;
  showInstanceNumber: boolean;
}

export interface FormColumn {
  id: string;
  title?: string;
  helpText?: string;
  width?: ColumnWidth; // Column width: px, %, auto, or 1fr
  widthPixels?: number; // For fixed pixel widths
  rowId?: string; // Optional grouping for rows
  fields: FormField[];
  order: number;
  conditions?: FormCondition[];
  createdAt?: string;
  updatedAt?: string;
}

export interface FormField {
  id: string;
  name: string;
  label: string;
  type: FieldType;
  dataType?: DataType; // Data type for text fields
  placeholder?: string;
  description?: string;
  helpText?: string; // Help text for users
  required: boolean;
  defaultValue?: any;
  order: number;
  properties: FieldProperties;
  validation: FieldValidation;
  conditions?: FormCondition[];
  logic?: FieldLogic;
  customCss?: string;
  labelPosition?: 'above' | 'left' | 'floating' | 'none'; // Label positioning options
  showLabel?: boolean;
  watermark?: string; // Watermark/placeholder text
  textRows?: number; // Number of rows for textarea
  comments?: boolean; // Enable comments on field
  scripts?: {
    validation?: string;
    onChange?: string;
    onFocus?: string;
    onBlur?: string;
  };
  inlineStyles?: string;
  containerStyles?: string;
  children?: FormField[]; // Nested fields (for container types like section/group)
  answers?: FormAnswer[]; // Answers for this field
  dataSource?: {
    serviceGuid?: string;
    objectGuid?: string;
    filters?: any[];
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface FormAnswer {
  id: string;
  name: string;
  label?: string;
  properties?: AnswerProperties;
}

export interface AnswerProperties {
  allowSave?: boolean;
  transformFormat?: string;
  [key: string]: any;
}

export type FieldType =
  // Basic Input Fields
  | 'text'          // Standard text input
  | 'textarea'      // Multi-line text input
  | 'rich_text'     // Inline text editor
  | 'number'        // Number input
  | 'numeric'       // Alias for number
  | 'password'      // Password input
  | 'email'         // Email input
  | 'phone'         // Phone number input
  | 'url'           // URL input

  // Choice Fields
  | 'select'        // Dropdown select
  | 'multiselect'   // Multi-select dropdown
  | 'radio'         // Radio button group
  | 'checkbox'      // Checkbox group
  | 'switch'        // Toggle switch

  // Advanced Fields
  | 'date'          // Date picker
  | 'file'          // File upload
  | 'image'         // Image upload/display
  | 'signature'     // Digital signature pad
  | 'rating'        // Star rating
  | 'slider'        // Range slider
  | 'range'         // Alias for slider
  | 'location'      // Geolocation/Address lookup
  | 'disclosure'    // Collapsible section
  | 'ink'           // Ink/Drawing field
  | 'lookup'        // Lookup/Search field
  | 'datasource'    // Data source driven field
  | 'datagrid'      // Data grid field
  | 'summary'       // Summary/Review field

  // Layout/Structural
  | 'divider'       // Horizontal rule
  | 'spacer'        // Vertical space
  | 'label'         // Static text label
  | 'section'       // Nested section
  | 'group'         // Group fields together
  
  // Logic/Action
  | 'button'        // Action button
  | 'hidden'        // Hidden field
  | 'calculation'   // Calculated field

  // Complex
  | 'address';       // Structured address fields

export type DataSourceType = 'api' | 'database' | 'csv' | 'static' | 'global' | 'supabase';

export interface DataSourceConfig {
  type?: DataSourceType;
  dataSourceId?: string;
  mode?: 'table' | 'query' | 'stored_procedure' | 'api_endpoint' | 'file' | 'rpc';
  objectName?: string;
  query?: string;
  endpoint?: string;
  mapping?: {
    label?: string;
    value?: string;
    storeWholeObject?: boolean;
    additionalMappings?: { source: string; target?: string }[];
    [key: string]: any;
  };

  // Supabase specific
  host?: string;
  serviceRoleKey?: string;
  serviceRoleSecret?: string;
  tableName?: string;
  rpcName?: string;
  select?: string;
  filter?: string;
  order?: string;
  
  // Legacy / API specific
  method?: 'GET' | 'POST';
  headers?: string;
  body?: string;
  responseKey?: string; // Path to array in response
  labelKey?: string; // Key to display
  valueKey?: string; // Key to store
  resultsPath?: string; // Alias for responseKey

  // Database specific
  table?: string;
  columns?: string[];
  connectionId?: string; // For database connections
  
  // CSV specific
  csvContent?: string; // Or URL to CSV

  // Display specific
  displayMode?: 'dropdown' | 'radio' | 'checkbox' | 'listbox' | 'autocomplete' | 'datagrid';
  allowMultiple?: boolean;
  allowUpload?: boolean;

  // Advanced Options
  distinct?: boolean | string;
  limit?: number;
  filters?: DataSourceFilter[];
}

export interface DataSourceFilter {
  id?: string;
  field: string;
  operator: ConditionOperator;
  value: any;
}

export type DataType = 'string' | 'number' | 'boolean' | 'date' | 'array' | 'object' | 'email' | 'password' | 'phone' | 'url' | 'text';

export interface FieldProperties {
  labelPosition?: 'top' | 'left' | 'right' | 'bottom';
  hideLabel?: boolean;
  placeholder?: string;
  dataType?: string;
  textRows?: number;
  options?: FieldOption[];
  min?: number;
  max?: number;
  step?: number;
  minDate?: string;
  maxDate?: string;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  accept?: string; // File types
  multiple?: boolean; // Multiple file/select
  allowMultiple?: boolean; // Allow multiple selection for checkboxes
  rows?: number; // Textarea rows
  cols?: number; // Textarea cols
  readOnly?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  autofocus?: boolean;
  autocomplete?: string; // Autocomplete config (API endpoint or static list)
  mask?: string; // Input mask
  prefix?: string;
  suffix?: string;
  currency?: string;
  dateFormat?: string;
  timeFormat?: string;
  width?: string;
  height?: string | number;
  colSpan?: number;
  htmlAutocomplete?: string;
  calculationExpression?: string;
  layout?: 'vertical' | 'horizontal';
  
  htmlContent?: string;
  text?: string;
  maxRating?: number;
  align?: 'left' | 'center' | 'right';
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  includeMiddleName?: boolean;
  
  // Text Field Properties
  inputType?: 'text' | 'email' | 'phone' | 'url' | 'password';
  multiline?: boolean;
  
  // Number Field Properties
  format?: 'number' | 'currency' | 'percentage';
  
  // Date Field Properties
  dateType?: 'date' | 'time' | 'datetime';
   
   // Fragment
  fragment?: {
    fragmentId: string;
    fragmentName?: string;
    variableMapping?: { source: string; target: string; type: 'in' | 'out' }[];
  };
  
  // Data Grid
  columns?: any[];
  selectionMode?: 'single' | 'multiple' | 'none';
  defaultMode?: 'read-only' | 'editable';
  isReadOnly?: boolean;
  showSelectionCheckbox?: boolean;
  allowAddRows?: boolean;
  showSearch?: boolean;
  showAdvancedFilters?: boolean;
  showExport?: boolean;
  showViewOptions?: boolean;

  // Calculated Fields
  calculation?: {
    enabled: boolean;
    type: 'formula' | 'sum' | 'average' | 'min' | 'max' | 'count' | 'concat';
    formula?: string;
    fields?: string[];
    separator?: string;
  };
  saveSelectedOnly?: boolean;

  maxSelection?: number;
  barcode?: {
    type?: string;
    staticText?: string;
    includeText?: boolean;
    width?: number;
    height?: number;
  };
  listSelect?: any;
  dropdown?: any;
  dataSource?: DataSourceConfig;
  sourceType?: 'manual' | 'datasource';
  
  // Rich Text
  showToolbar?: boolean;
  minHeight?: string;

  // Image
  altText?: string;

  // Address/Geolocation
  showMap?: boolean;
  enableGeolocation?: boolean;
  collectCoordinates?: boolean;
  enableGoogleLookup?: boolean;
  googleMapsApiKey?: string;
  hideAddress2?: boolean;
  hideCity?: boolean;
  hideState?: boolean;
  hideZip?: boolean;
  hideCountry?: boolean;

  // Disclosure
  defaultOpen?: boolean;

  // Other Properties
  toolbar?: string[];
  geolocation?: {
    autoDetect: boolean;
    accuracy: number;
    timeout: number;
    enableHighAccuracy: boolean;
  };
  ink?: {
    width: number;
    height: number;
    penColor: string;
    penWidth: number;
    required: boolean;
  };
  maxSize?: number;
  autoLogic?: {
    rules: any[];
    insertContent: string;
    excludeContent: boolean;
  };
  validator?: {
    expression: string;
    errorMessage: string;
  };
  variable?: {
    expression: string;
    scope: string;
    persist: boolean;
  };
  contentLibrary?: {
    allowMultiple: boolean;
    preview: boolean;
    types: string[];
  };
  button?: {
    text: string;
    action: string;
    style: string;
  };
  chart?: {
    type: string;
    showLegend: boolean;
    showLabels: boolean;
  };
}

export interface FieldOption {
  label: string;
  value: string;
  default?: boolean;
}

export interface FieldValidation {
  required?: boolean;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  custom?: string; // Custom validation function name or script
  message?: string; // Custom error message
  minValue?: number;
  maxValue?: number;
  minDate?: string;
  maxDate?: string;
  maxSelection?: number;
  minRows?: number;
  maxRows?: number;
  customMessage?: string;
  customRegex?: string;
  fileTypes?: string[];
  maxFileSize?: number;
  rules?: ValidationRule[];
}

export interface ValidationRule {
  type: 'required' | 'min' | 'max' | 'email' | 'url' | 'compare' | 'field_length' | 'regular_expression' | 'custom';
  message?: string;
  value?: any;
  operator?: 'equals' | 'not_equals' | 'greater_than' | 'less_than' | 'greater_equal' | 'less_equal' | 'contains' | 'starts_with' | 'ends_with' | 'matches_regex';
  customRegex?: string;
  customMessage?: string;
}

export interface FormValidationResult {
  isValid: boolean;
  errors: Record<string, string[]>;
}

export interface FormSubmission {
  id: string;
  formId: string;
  data: Record<string, any>;
  metadata?: {
    submittedAt: string;
    submittedBy?: string;
    ipAddress?: string;
    userAgent?: string;
    [key: string]: any;
  };
  createdAt: string;
  updatedAt: string;
  status?: 'draft' | 'submitted' | 'approved' | 'rejected' | 'PENDING_APPROVAL';
  approvals?: any[]; // Array of Approval objects
}

export interface FieldLogic {
  action?: 'show' | 'hide' | 'enable' | 'disable' | 'require' | 'optional';
  when?: 'all' | 'any';
  conditions?: LogicCondition[];
  computed?: string;
  calculatedValue?: string;
  readonlyWhenCalculated?: boolean;
  defaultValue?: string;
}

export interface LogicCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'starts_with' | 'ends_with' | 'greater_than' | 'less_than' | 'is_empty' | 'is_not_empty';
  value: any;
}

export interface PageNavigation {
  nextLabel?: string;
  prevLabel?: string;
  showNext?: boolean;
  showPrev?: boolean;
}

export interface SelectedElement {
  type: 'page' | 'section' | 'column' | 'field' | 'answer';
  id: string;
  parentId?: string; // For fields (columnId), columns (sectionId), sections (pageId)
}

export interface DraggedElement {
  type: 'field' | 'section' | 'column';
  data: any; // The field template or existing field data
}

export interface FormRevision {
  id: string;
  formId: string;
  version: string;
  schema: FormSchema;
  createdAt: string;
  createdBy: string;
  createdByName?: string;
  createdByEmail?: string;
  comment?: string;
}

export interface FormTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  thumbnail?: string;
  schema: FormSchema;
}

// Condition Types
export interface FormCondition {
  id?: string;
  type?: 'show' | 'hide' | 'enable' | 'disable' | 'set_value' | 'set_required';
  operator?: 'and' | 'or' | ConditionOperator;
  rules?: ConditionRule[];
  
  // Legacy/Simple condition support
  fieldId?: string;
  value?: any;
  logic?: 'AND' | 'OR';
}

export type SectionLayout = 
  | 'single'  // One column
  | 'two_col' // Two equal columns
  | 'three_col' // Three equal columns
  | 'grid'    // Custom grid layout
  | 'table'   // Table layout for repeatable fields
  | { type: string; gap?: number; minColumnWidth?: number };

export type ColumnWidth = string;

export interface FormWorkflow {
  id: string;
  name: string;
  trigger: WorkflowTrigger;
  actions: WorkflowAction[];
  enabled: boolean;
  internal?: boolean; // Auto-managed by the builder (e.g. page approval gates) — hidden from the Workflow Builder list
}

export interface WorkflowTrigger {
  type: WorkflowTriggerType;
  config: any;
}

export type WorkflowTriggerType =
  | 'form_submit'
  | 'on_submit'
  | 'on_approve'
  | 'on_reject'
  | 'on_condition'
  | 'field_change'
  | 'page_load'
  | 'page_complete'; // Internal: fires when a gated page is completed. config: { pageId: string }

export interface WorkflowAction {
  id: string;
  type: WorkflowActionType;
  config: WorkflowActionConfig;
  conditions?: FormCondition[];
  children?: WorkflowAction[];
  elseChildren?: WorkflowAction[];
}

export interface WorkflowActionConfig {
  type?: 'success' | 'error' | 'info' | 'warning'; // For show_message
  message?: string; // For show_message
  url?: string; // For redirect
  openInNewTab?: boolean; // For redirect
  title?: string;
  description?: string;
  fieldId?: string;
  value?: any;
  stepName?: string;
  assignee?: string;
  formId?: string;
  method?: string;
  headers?: string;
  [key: string]: any;
}

export type WorkflowActionType = 
  | 'show_message'
  | 'redirect'
  | 'update_field_value'
  | 'start_approval'
  | 'assign_form'
  | 'create_salesforce_record'
  | 'create_dynamics_record'
  | 'supabase_create_row'
  | 'supabase_delete_row'
  | 'supabase_get_row'
  | 'supabase_get_many_rows'
  | 'supabase_update_row'
  | 'generate_document'
  | 'api_call'
  | 'webhook'
  | 'email'
  | 'notification'
  | 'script'
  | 'condition'
  | 'loop'
  | 'delay'
  | 'transform_data'
  | 'update_variable'
  | 'send_email'
  | 'approval_request'
  | 'wait_for_approval'
  | 'send_slack'
  | 'send_discord'
  | 'send_teams'
  | 'generate_csv'
  | 'google_sheets_append'
  | 'ftp_upload'
  | 'pdf_generate'
  | 'goto'
  | 'update_style'
  | 'custom_finish_page'
  | 'page_approval_gate' // Internal: used only by auto-managed page-approval workflows
  // Logic & Data
  | 'filter'
  | 'limit'
  | 'remove_duplicates'
  | 'split_out'
  | 'aggregate'
  | 'sort'
  | 'custom_code'
  | 'date_time_manipulation'
  | 'crypto_utilities'
  | 'compression'
  // Files & Formats
  | 'convert_to_file'
  | 'extract_from_file'
  | 'edit_image'
  | 'html_operation'
  | 'markdown_operation'
  | 'xml_operation'
  | 'json_operation'
  | 'binary_operation'
  // Networking
  | 'http_request'
  | 'respond_to_webhook'
  | 'ftp_operation'
  | 'sftp_operation'
  // Utilities
  | 'no_op'
  | 'human_in_the_loop'
  | 'datatable_operation'
  | 'execution_data'
  // Communication
  | 'telegram_notification'
  | 'whatsapp_notification'
  | 'outlook_operation'
  | 'respond_to_chat'
  // Logic & Control Flow
  | 'merge'
  | 'compare'
  | 'stop_error'
  | 'switch'
  | 'execute_sub_workflow'
  | 'redirect_to_form'
  | (string & {});

export interface WorkflowStep {
  id: string;
  type: 'email' | 'webhook' | 'notification' | 'approval' | 'script';
  config: any;
  order: number;
}

export interface FormVariable {
  id: string;
  name: string;
  type: DataType;
  defaultValue?: any;
  scope: 'form' | 'session' | 'global';
  description?: string;
}

export interface FormSettings {
  theme: 'light' | 'dark' | 'auto';
  layout: 'standard' | 'stepper' | 'single_page';
  allowAnonymous: boolean;
  saveProgress: boolean;
  publicAccess: boolean;
  customCss?: string;
  urlVariables?: string;
  submitButtonText: string;
  successMessage?: string;
  errorMessage?: string;
  submitButton?: {
    text: string;
    style?: string;
    position?: 'left' | 'center' | 'right';
    successMessage?: string;
    errorMessage?: string;
    redirectUrl?: string;
  };
  notifications?: NotificationSettings;
  branding?: BrandingSettings;
  enableReviewPage?: boolean;
  submissionPage?: {
    enabled: boolean;
    content?: string;
  };
  style?: FormStyleSettings;
  header?: FormHeaderSettings;
  footer?: FormFooterSettings;
  multiPage?: boolean;
  enableApprovals?: boolean;
  showProgress?: boolean;
  hideTitle?: boolean;
  accessControl?: {
    level: 'public' | 'members' | 'private' | 'authenticated';
    password?: string;
    allowedEmails?: string[];
    maxSubmissions?: number;
    submissionDeadline?: string;
    requireLogin?: boolean;
  };
  versioning?: {
    strictVersioning: boolean;
    publicVersionSelection: boolean;
  };
  localizationEnabled?: boolean;
  layoutBlocks?: LayoutBlock[];
}

export interface TreeNode {
  id: string;
  type: 'page' | 'section' | 'column' | 'field' | 'answer';
  name: string;
  data?: any;
  children?: TreeNode[];
  parentId?: string;
}

export interface FormStyleSettings {
  width?: 'full' | 'narrow' | 'custom' | 'centered';
  maxWidth?: string;
  backgroundColor?: string;
  backgroundType?: 'color' | 'image' | 'pattern' | 'gradient';
  backgroundImage?: string;
  backgroundGradient?: string;
  fontFamily?: string;
  fontSize?: string;
  borderRadius?: string;
  borderWidth?: string;
  boxShadow?: string;
  padding?: string;
  primaryColor?: string;
  inputBackground?: string;
  inputStyle?: 'outlined' | 'filled' | 'underlined';
  borderColor?: string;
  textColor?: string;
  headingScale?: number;
  backgroundPattern?: string;
}

export interface FormHeaderSettings {
  enabled: boolean;
  content?: string;
  alignment?: 'left' | 'center' | 'right';
  height?: number;
  logoUrl?: string;
}

export interface FormFooterSettings {
  enabled: boolean;
  content?: string;
  alignment?: 'left' | 'center' | 'right';
  height?: number;
}

export interface NotificationSettings {
  onSubmission: boolean;
  submissionEmails: string[];
  customSubject?: string;
}

export interface BrandingSettings {
  logo?: string;
  primaryColor?: string;
  secondaryColor?: string;
  fontFamily?: string;
}

export interface ConditionRule {
  id?: string;
  field: string;
  operator: string;
  value: any;
  valueType?: 'value' | 'field' | 'variable' | 'expression';
}

export type ConditionOperator = 
  | 'equals' 
  | 'not_equals' 
  | 'contains' 
  | 'starts_with' 
  | 'ends_with' 
  | 'greater_than' 
  | 'less_than' 
  | 'is_empty' 
  | 'is_not_empty'
  | 'is_true'
  | 'is_false';

export interface RepeatableConfig {
  enabled?: boolean;
  minRows?: number;
  maxRows?: number;
  addButtonText?: string;
  removeButtonText?: string;
}

export interface LayoutBlock {
  id: string;
  type: 'header' | 'footer' | 'form' | 'text' | 'image' | 'video' | 'divider' | 'spacer' | 'html' | 'code' | 'script' | 'button' | 'columns';
  content?: string;
  config?: any;
}

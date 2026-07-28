import React, { useMemo, useState } from 'react';
import { 
  Mail, 
  MessageSquare, 
  Link, 
  Variable, 
  Clock, 
  Code, 
  Webhook, 
  Database, 
  FileText, 
  Slack, 
  MessageCircle, 
  FileSpreadsheet, 
  Upload, 
  File,
  CheckSquare,
  UserCheck,
  GitFork,
  Repeat,
  ArrowUpCircle,
  Palette,
  Zap,
  Plus,
  Edit2,
  Trash2,
  Filter,
  Merge,
  Divide,
  XCircle,
  Split,
  PlayCircle,
  Forward,
  Calendar,
  Terminal,
  Shield,
  Archive,
  FileSearch,
  Image as ImageIcon,
  FileType,
  Hash,
  Binary,
  Globe,
  Table,
  Activity,
  Server,
  Send,
  Smartphone,
  MessageSquareText,
  MousePointer2,
  Search,
  Sparkles
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { WorkflowActionType } from '@/types/form-builder';
import { usePluginsOptional } from '@/lib/plugin-context';
import { Plugin } from '@/lib/plugin-service';
import { Input } from '@/components/ui/input';

interface SidebarItemProps {
  type: WorkflowActionType;
  label: string;
  icon: React.ReactNode;
  onAdd?: (type: WorkflowActionType) => void;
}

const STATIC_ACTION_CATEGORIES = [
  {
    title: 'Logic & Data',
    actions: [
      { type: 'condition', label: 'If/Else', icon: <GitFork className="h-4 w-4" /> },
      { type: 'filter', label: 'Filter', icon: <Filter className="h-4 w-4" /> },
      { type: 'limit', label: 'Limit', icon: <Filter className="h-4 w-4" /> },
      { type: 'sort', label: 'Sort', icon: <ArrowUpCircle className="h-4 w-4" /> },
      { type: 'remove_duplicates', label: 'Remove Duplicates', icon: <Trash2 className="h-4 w-4" /> },
      { type: 'aggregate', label: 'Aggregate', icon: <Plus className="h-4 w-4" /> },
      { type: 'loop', label: 'Loop', icon: <Repeat className="h-4 w-4" /> },
      { type: 'custom_code', label: 'Custom Code (JS/Py)', icon: <Terminal className="h-4 w-4" /> },
      { type: 'date_time_manipulation', label: 'Date & Time', icon: <Calendar className="h-4 w-4" /> },
      { type: 'crypto_utilities', label: 'Crypto', icon: <Shield className="h-4 w-4" /> },
      { type: 'compression', label: 'Compression', icon: <Archive className="h-4 w-4" /> },
      { type: 'update_variable', label: 'Set Variable', icon: <Variable className="h-4 w-4" /> },
    ] as { type: WorkflowActionType; label: string; icon: React.ReactNode }[],
  },
  {
    title: 'Files & Formats',
    actions: [
      { type: 'convert_to_file', label: 'Convert to File', icon: <FileText className="h-4 w-4" /> },
      { type: 'extract_from_file', label: 'Extract from File', icon: <FileSearch className="h-4 w-4" /> },
      { type: 'edit_image', label: 'Edit Image', icon: <ImageIcon className="h-4 w-4" /> },
      { type: 'html_operation', label: 'HTML', icon: <FileType className="h-4 w-4" /> },
      { type: 'markdown_operation', label: 'Markdown', icon: <FileType className="h-4 w-4" /> },
      { type: 'xml_operation', label: 'XML', icon: <FileType className="h-4 w-4" /> },
      { type: 'json_operation', label: 'JSON', icon: <Hash className="h-4 w-4" /> },
      { type: 'binary_operation', label: 'Binary', icon: <Binary className="h-4 w-4" /> },
    ] as { type: WorkflowActionType; label: string; icon: React.ReactNode }[],
  },
  {
    title: 'Communication',
    actions: [
      { type: 'custom_finish_page', label: 'Custom Finish Page', icon: <CheckSquare className="h-4 w-4" /> },
      { type: 'send_email', label: 'Send Email', icon: <Mail className="h-4 w-4" /> },
      { type: 'send_slack', label: 'Slack', icon: <Slack className="h-4 w-4" /> },
      { type: 'send_discord', label: 'Discord', icon: <MessageCircle className="h-4 w-4" /> },
      { type: 'send_teams', label: 'Teams', icon: <MessageCircle className="h-4 w-4" /> },
      { type: 'telegram_notification', label: 'Telegram', icon: <Send className="h-4 w-4" /> },
      { type: 'whatsapp_notification', label: 'WhatsApp', icon: <Smartphone className="h-4 w-4" /> },
      { type: 'outlook_operation', label: 'Outlook', icon: <Mail className="h-4 w-4" /> },
      { type: 'respond_to_chat', label: 'Respond to Chat', icon: <MessageSquareText className="h-4 w-4" /> },
      { type: 'approval_request', label: 'Approval Request', icon: <UserCheck className="h-4 w-4" /> },
      { type: 'wait_for_approval', label: 'Wait for Approval', icon: <Clock className="h-4 w-4" /> },
    ] as { type: WorkflowActionType; label: string; icon: React.ReactNode }[],
  },
  {
    title: 'Networking',
    actions: [
      { type: 'http_request', label: 'HTTP Request', icon: <Globe className="h-4 w-4" /> },
      { type: 'webhook', label: 'Webhook', icon: <Webhook className="h-4 w-4" /> },
      { type: 'respond_to_webhook', label: 'Respond to Webhook', icon: <Forward className="h-4 w-4" /> },
      { type: 'ftp_operation', label: 'FTP', icon: <Upload className="h-4 w-4" /> },
      { type: 'sftp_operation', label: 'SFTP', icon: <Server className="h-4 w-4" /> },
    ] as { type: WorkflowActionType; label: string; icon: React.ReactNode }[],
  },
  {
    title: 'Utilities',
    actions: [
      { type: 'datatable_operation', label: 'Data Table', icon: <Table className="h-4 w-4" /> },
      { type: 'execution_data', label: 'Execution Data', icon: <Activity className="h-4 w-4" /> },
      { type: 'human_in_the_loop', label: 'Human in Loop', icon: <MousePointer2 className="h-4 w-4" /> },
      { type: 'no_op', label: 'No Operation', icon: <XCircle className="h-4 w-4" /> },
      { type: 'update_style', label: 'Update Styles', icon: <Palette className="h-4 w-4" /> },
    ] as { type: WorkflowActionType; label: string; icon: React.ReactNode }[],
  },
  {
    title: 'Integrations',
    actions: [
      { type: 'supabase_create_row', label: 'Supabase: Create', icon: <Plus className="h-4 w-4" /> },
      { type: 'create_salesforce_record', label: 'Salesforce', icon: <Database className="h-4 w-4" /> },
      { type: 'create_dynamics_record', label: 'Dynamics 365', icon: <Database className="h-4 w-4" /> },
      { type: 'generate_document', label: 'Generate Document', icon: <FileText className="h-4 w-4" /> },
      { type: 'generate_csv', label: 'Generate CSV', icon: <FileSpreadsheet className="h-4 w-4" /> },
      { type: 'google_sheets_append', label: 'Google Sheets', icon: <FileSpreadsheet className="h-4 w-4" /> },
    ] as { type: WorkflowActionType; label: string; icon: React.ReactNode }[],
  },
  {
    title: 'AI',
    actions: [
      { type: 'ai_generate', label: 'AI Generate (LLM)', icon: <Sparkles className="h-4 w-4" /> },
    ] as { type: WorkflowActionType; label: string; icon: React.ReactNode }[],
  },
  {
    title: 'Advanced Control',
    actions: [
      { type: 'merge', label: 'Merge', icon: <Merge className="h-4 w-4" /> },
      { type: 'compare', label: 'Compare', icon: <Divide className="h-4 w-4" /> },
      { type: 'stop_error', label: 'Stop and Error', icon: <XCircle className="h-4 w-4" /> },
      { type: 'switch', label: 'Switch', icon: <Split className="h-4 w-4" /> },
      { type: 'goto', label: 'Go To Step', icon: <ArrowUpCircle className="h-4 w-4" /> },
      { type: 'execute_sub_workflow', label: 'Execute Sub Workflow', icon: <PlayCircle className="h-4 w-4" /> },
      { type: 'redirect_to_form', label: 'Redirect to Form', icon: <Forward className="h-4 w-4" /> },
    ] as { type: WorkflowActionType; label: string; icon: React.ReactNode }[],
  },
];

interface SidebarItemProps {
  type: WorkflowActionType;
  label: string;
  icon: React.ReactNode;
  onAdd?: (type: WorkflowActionType) => void;
}

function SidebarItem({ type, label, icon, onAdd }: SidebarItemProps) {
  // Support for HTML5 Drag and Drop (for React Flow)
  const onDragStart = (event: React.DragEvent) => {
    event.dataTransfer.setData('application/reactflow', type);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <button
      type="button"
      draggable
      onDragStart={onDragStart}
      onClick={() => onAdd?.(type)}
      className="flex w-full items-center gap-3 p-3 bg-white border rounded-md shadow-sm cursor-grab hover:border-blue-500 hover:shadow-md transition-all text-left"
    >
      <div className="text-gray-500">
        {icon}
      </div>
      <span className="text-sm font-medium">{label}</span>
    </button>
  );
}

export function WorkflowSidebar({ onAddAction }: { onAddAction?: (type: WorkflowActionType) => void }) {
  const { plugins } = usePluginsOptional() || { plugins: [] };
  const [searchQuery, setSearchQuery] = useState('');

  const filteredStaticCategories = useMemo(() => {
    if (!searchQuery.trim()) return STATIC_ACTION_CATEGORIES;

    const query = searchQuery.toLowerCase();
    return STATIC_ACTION_CATEGORIES.map(category => ({
      ...category,
      actions: category.actions.filter(action => 
        action.label.toLowerCase().includes(query) || 
        action.type.toLowerCase().includes(query)
      )
    })).filter(category => category.actions.length > 0);
  }, [searchQuery]);

  const groupedPlugins = useMemo(() => {
    const groups: Record<string, Plugin[]> = {};
    const query = searchQuery.toLowerCase().trim();

    plugins
      .filter(p => p.type === 'workflow-step')
      .filter(p => !query || p.name.toLowerCase().includes(query) || (p.category && p.category.toLowerCase().includes(query)))
      .forEach(p => {
        const category = p.category || 'Plugins';
        if (!groups[category]) {
          groups[category] = [];
        }
        groups[category].push(p);
      });
    return groups;
  }, [plugins, searchQuery]);

  const hasResults = filteredStaticCategories.length > 0 || Object.keys(groupedPlugins).length > 0;

  return (
    <div className="w-64 border-r bg-gray-50/50 flex flex-col h-full">
      <div className="p-4 border-b bg-white">
        <h3 className="font-semibold text-gray-900 mb-1">Workflow Actions</h3>
        <p className="text-xs text-gray-500 mb-3">Drag actions to the canvas or click to add</p>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
          <Input
            type="search"
            placeholder="Search actions..."
            className="pl-9 h-9 text-sm"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {!hasResults && (
          <div className="text-center py-8">
            <p className="text-sm text-gray-500">No actions found matching "{searchQuery}"</p>
          </div>
        )}

        {filteredStaticCategories.map(category => (
          <div key={category.title}>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">{category.title}</h4>
            <div className="space-y-2">
              {category.actions.map(action => (
                <SidebarItem 
                  key={action.type} 
                  type={action.type} 
                  label={action.label} 
                  icon={action.icon} 
                  onAdd={onAddAction} 
                />
              ))}
            </div>
          </div>
        ))}

        {Object.entries(groupedPlugins).map(([category, categoryPlugins]) => (
          <div key={category}>
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">{category}</h4>
            <div className="space-y-2">
              {categoryPlugins.map(plugin => (
                <SidebarItem 
                  key={plugin.id} 
                  type={plugin.key as WorkflowActionType} 
                  label={plugin.name} 
                  icon={<Zap className="h-4 w-4 text-yellow-500" />} 
                  onAdd={onAddAction} 
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

import React, { memo } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { WorkflowAction } from '@/types/form-builder';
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
  MoreHorizontal,
  ArrowUpCircle,
  Zap,
  Filter,
  Merge,
  Divide,
  XCircle,
  Split,
  PlayCircle,
  Forward,
  Trash2,
  Plus,
  Terminal,
  Calendar,
  Shield,
  Archive,
  FileSearch,
  Image as ImageIcon,
  FileType,
  Hash,
  Binary,
  Globe,
  Server,
  Send,
  Smartphone,
  MessageSquareText,
  MousePointer2,
  Table,
  Activity
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Map icons (copied from WorkflowSidebar)
const iconMap: Record<string, any> = {
  send_email: Mail,
  show_message: MessageSquare,
  redirect: Link,
  update_variable: Variable,
  delay: Clock,
  script: Code,
  transform_data: Code,
  api_call: Webhook,
  webhook: Webhook,
  save_to_database: Database,
  generate_document: FileText,
  send_slack: Slack,
  send_discord: MessageCircle,
  google_sheets_append: FileSpreadsheet,
  ftp_upload: Upload,
  pdf_generate: File,
  approval_request: UserCheck,
  condition: GitFork,
  loop: Repeat,
  goto: ArrowUpCircle,
  filter: Filter,
  merge: Merge,
  compare: Divide,
  stop_error: XCircle,
  switch: Split,
  execute_sub_workflow: PlayCircle,
  redirect_to_form: Forward,
  // New actions
  limit: Filter,
  sort: ArrowUpCircle,
  remove_duplicates: Trash2,
  aggregate: Plus,
  custom_code: Terminal,
  date_time_manipulation: Calendar,
  crypto_utilities: Shield,
  compression: Archive,
  convert_to_file: FileText,
  extract_from_file: FileSearch,
  edit_image: ImageIcon,
  html_operation: FileType,
  markdown_operation: FileType,
  xml_operation: FileType,
  json_operation: Hash,
  binary_operation: Binary,
  http_request: Globe,
  respond_to_webhook: Forward,
  ftp_operation: Upload,
  sftp_operation: Server,
  telegram_notification: Send,
  whatsapp_notification: Smartphone,
  outlook_operation: Mail,
  respond_to_chat: MessageSquareText,
  datatable_operation: Table,
  execution_data: Activity,
  human_in_the_loop: MousePointer2,
  no_op: XCircle
};

export const CustomNode = memo(({ data, selected, targetPosition = Position.Top, sourcePosition = Position.Bottom }: NodeProps<{ 
  action: WorkflowAction; 
  label: string; 
  onEdit: (id: string) => void;
  lockedBy?: { name: string; color: string; };
}>) => {
  const Icon = iconMap[data.action.type] || Zap;
  const isCondition = ['condition', 'filter', 'compare'].includes(data.action.type);
  const isLoop = data.action.type === 'loop';
  const isStop = data.action.type === 'stop_error';
  const isSwitch = data.action.type === 'switch';
  const isHorizontal = sourcePosition === Position.Right;
  const { lockedBy } = data;

  return (
    <div
      draggable={!lockedBy}
      title={lockedBy ? `Locked by ${lockedBy.name}` : data.action.config.description}
      onDragStart={(e) => {
        if (lockedBy) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.setData('application/reactflow-move', data.action.id);
        e.dataTransfer.effectAllowed = 'move';
        // e.stopPropagation(); // Let it bubble so React Flow knows? No, we want HTML5 drag.
      }}
      onClick={(e) => {
        if (lockedBy) {
           e.stopPropagation();
           return;
        }
        data.onEdit(data.action.id);
      }}
      className={cn(
        "nodrag px-4 py-2 shadow-md rounded-md bg-white border-2 min-w-[200px] relative",
        selected ? "border-blue-500" : "border-gray-200",
        !lockedBy && "hover:border-blue-300 transition-colors cursor-grab active:cursor-grabbing",
        lockedBy && "cursor-not-allowed opacity-90"
      )}
      style={lockedBy ? { borderColor: lockedBy.color, boxShadow: `0 0 0 2px ${lockedBy.color}40` } : undefined}
    >
      {lockedBy && (
        <div 
           className="absolute -top-3 right-2 px-2 py-0.5 rounded-full text-[10px] text-white font-bold z-10 shadow-sm truncate max-w-[120px]"
           style={{ backgroundColor: lockedBy.color }}
        >
           {lockedBy.name}
        </div>
      )}
      <Handle type="target" position={targetPosition} className="w-3 h-3 !bg-gray-400" />
      
      <div className="flex items-center">
        {/* Grip removed, whole node is draggable */}
        
        <div className={cn(
          "rounded-full p-2 mr-3",
          "bg-gray-100 text-gray-600"
        )}>
          <Icon className="w-4 h-4" />
        </div>
        <div className="flex-1">
          <div className="text-sm font-bold text-gray-900">{data.label}</div>
          <div className="text-xs text-gray-500 capitalize">{data.action.type?.replace(/_/g, ' ') || 'Action'}</div>
          {data.action.type === 'goto' && data.action.config.targetStepId && (
            <div className="text-[10px] text-blue-600 font-medium mt-0.5">
              → {data.action.config.targetStepId}
            </div>
          )}
        </div>
      </div>

      {/* Condition nodes have two outputs: True/False */}
      {isCondition ? (
        isHorizontal ? (
          <div className="absolute top-0 right-0 h-full flex flex-col justify-between py-2 transform translate-x-1/2">
             <div className="relative">
                <Handle 
                  type="source" 
                  position={Position.Right} 
                  id="true" 
                  className="!bg-green-500 w-3 h-3" 
                  style={{ top: 15, right: 0, position: 'relative', transform: 'none' }}
                />
                <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 text-[10px] font-bold text-green-600 whitespace-nowrap">Yes</span>
             </div>
             <div className="relative">
                <Handle 
                  type="source" 
                  position={Position.Right} 
                  id="false" 
                  className="!bg-red-500 w-3 h-3"
                  style={{ top: -15, right: 0, position: 'relative', transform: 'none' }}
                />
                <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 text-[10px] font-bold text-red-600 whitespace-nowrap">No</span>
             </div>
          </div>
        ) : (
          <div className="absolute bottom-0 left-0 w-full flex justify-between px-8 transform translate-y-1/2">
            <div className="relative">
              <Handle 
                  type="source" 
                  position={Position.Bottom} 
                  id="true" 
                  className="!bg-green-500 w-3 h-3" 
                  style={{ left: 0, position: 'relative', transform: 'none' }}
              />
              <span className="absolute top-full left-1/2 -translate-x-1/2 text-[10px] font-bold text-green-600 mt-1">Yes</span>
            </div>
            <div className="relative">
               <Handle 
                  type="source" 
                  position={Position.Bottom} 
                  id="false" 
                  className="!bg-red-500 w-3 h-3"
                  style={{ left: 0, position: 'relative', transform: 'none' }}
               />
               <span className="absolute top-full left-1/2 -translate-x-1/2 text-[10px] font-bold text-red-600 mt-1">No</span>
            </div>
          </div>
        )
      ) : isLoop ? (
        isHorizontal ? (
          <div className="absolute top-0 right-0 h-full flex flex-col justify-between py-2 transform translate-x-1/2">
             <div className="relative">
                <Handle 
                  type="source" 
                  position={Position.Right} 
                  // No ID for default handle (Loop Start)
                  className="!bg-blue-500 w-3 h-3" 
                  style={{ top: 15, right: 0, position: 'relative', transform: 'none' }}
                />
                <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 text-[10px] font-bold text-blue-600 whitespace-nowrap">Loop</span>
             </div>
             <div className="relative">
                <Handle 
                  type="source" 
                  position={Position.Right} 
                  id="false" 
                  className="!bg-gray-500 w-3 h-3"
                  style={{ top: -15, right: 0, position: 'relative', transform: 'none' }}
                />
                <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 text-[10px] font-bold text-gray-600 whitespace-nowrap">Done</span>
             </div>
          </div>
        ) : (
          <div className="absolute bottom-0 left-0 w-full flex justify-between px-8 transform translate-y-1/2">
            <div className="relative">
              <Handle 
                  type="source" 
                  position={Position.Bottom} 
                  // No ID for default handle (Loop Start)
                  className="!bg-blue-500 w-3 h-3" 
                  style={{ left: 0, position: 'relative', transform: 'none' }}
              />
              <span className="absolute top-full left-1/2 -translate-x-1/2 text-[10px] font-bold text-blue-600 mt-1">Loop</span>
            </div>
            <div className="relative">
               <Handle 
                  type="source" 
                  position={Position.Bottom} 
                  id="false" 
                  className="!bg-gray-500 w-3 h-3"
                  style={{ left: 0, position: 'relative', transform: 'none' }}
               />
               <span className="absolute top-full left-1/2 -translate-x-1/2 text-[10px] font-bold text-gray-600 mt-1">Done</span>
            </div>
          </div>
        )
      ) : isSwitch ? (
        <div className="absolute bottom-0 left-0 w-full flex justify-around transform translate-y-1/2 px-4">
           {/* Generic multi-output for switch */}
           {(data.action.config.cases || ['Default']).map((caseLabel: string, idx: number) => (
             <div key={idx} className="relative">
                <Handle 
                  type="source" 
                  position={Position.Bottom} 
                  id={`case-${idx}`} 
                  className="!bg-purple-500 w-3 h-3"
                  style={{ left: 0, position: 'relative', transform: 'none' }}
                />
                <span className="absolute top-full left-1/2 -translate-x-1/2 text-[8px] font-bold text-purple-600 mt-1 whitespace-nowrap">
                  {caseLabel}
                </span>
             </div>
           ))}
        </div>
      ) : isStop ? (
        /* No output handle for stop node */
        null
      ) : (
        <Handle type="source" position={sourcePosition} className="w-3 h-3 !bg-gray-400" />
      )}
    </div>
  );
});

CustomNode.displayName = 'CustomNode';

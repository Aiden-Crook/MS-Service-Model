import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MessageSquare, X, Send, Check, MoreHorizontal, Trash, Reply } from 'lucide-react';
import { Comment, CommentReply } from '@/hooks/useRealtimeCollaboration';
import { useCollaborativeContext } from '@/lib/collaborative-context';
import { useAuth } from '@/lib/auth';
import { formatDistanceToNow } from '@/utils/date';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

// --- Components ---

interface CommentMarkerProps {
  comment: Comment;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
}

const CommentMarker = ({ comment, isSelected, onClick }: CommentMarkerProps) => {
  return (
    <div
      className={cn(
        "absolute z-50 transform -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-transform hover:scale-110",
        isSelected ? "scale-125 z-[60]" : ""
      )}
      style={{
        left: comment.position?.x || 0,
        top: comment.position?.y || 0,
      }}
      onClick={onClick}
    >
      <div className={cn(
        "relative flex items-center justify-center w-8 h-8 rounded-full shadow-lg border-2 border-white",
        comment.isResolved ? "bg-gray-400" : "bg-blue-600"
      )}>
        <Avatar className="h-7 w-7">
          <AvatarFallback className={cn(
            "text-[10px] font-bold text-white bg-transparent"
          )}>
            {comment.userName.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        {isSelected && (
          <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
        )}
      </div>
    </div>
  );
};

interface CommentThreadProps {
  comment: Comment;
  currentUser: any;
  onClose: () => void;
  onReply: (commentId: string, content: string) => void;
  onResolve: (commentId: string) => void;
  onDelete: (commentId: string) => void;
}

const CommentThread = ({ comment, currentUser, onClose, onReply, onResolve, onDelete }: CommentThreadProps) => {
  const [replyContent, setReplyContent] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [comment.replies]);

  const handleSubmitReply = () => {
    if (!replyContent.trim()) return;
    onReply(comment.id, replyContent);
    setReplyContent('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmitReply();
    }
  };

  return (
    <div 
      className="absolute z-50 w-80 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 flex flex-col max-h-[400px]"
      style={{
        left: (comment.position?.x || 0) + 20,
        top: (comment.position?.y || 0) + 20,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-gray-100 dark:border-gray-700">
        <div className="flex items-center gap-2">
          <Avatar className="h-6 w-6">
            <AvatarFallback className="text-xs">{comment.userName.charAt(0)}</AvatarFallback>
          </Avatar>
          <span className="font-semibold text-sm text-gray-900 dark:text-gray-100">{comment.userName}</span>
          <span className="text-xs text-gray-400">{formatDistanceToNow(comment.timestamp, { addSuffix: true })}</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => onResolve(comment.id)}
            title={comment.isResolved ? "Reopen" : "Resolve"}
          >
            <Check className={cn("h-4 w-4", comment.isResolved ? "text-green-600" : "text-gray-400")} />
          </Button>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6">
                <MoreHorizontal className="h-4 w-4 text-gray-400" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onDelete(comment.id)} className="text-red-600">
                <Trash className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
            <X className="h-4 w-4 text-gray-400" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Main Comment */}
        <div className="text-sm text-gray-700 dark:text-gray-300">
          {comment.content}
        </div>

        {/* Replies */}
        {comment.replies.map((reply) => (
          <div key={reply.id} className="flex gap-2 pl-2 border-l-2 border-gray-100 dark:border-gray-700">
            <Avatar className="h-5 w-5 mt-0.5">
              <AvatarFallback className="text-[10px]">{reply.userName.charAt(0)}</AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-xs text-gray-900 dark:text-gray-100">{reply.userName}</span>
                <span className="text-[10px] text-gray-400">{formatDistanceToNow(reply.timestamp, { addSuffix: true })}</span>
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {reply.content}
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 rounded-b-lg">
        <div className="flex gap-2">
          <Textarea
            value={replyContent}
            onChange={(e) => setReplyContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Reply..."
            className="min-h-[36px] max-h-[100px] resize-none py-2 text-sm"
          />
          <Button 
            size="icon" 
            className="h-[36px] w-[36px] shrink-0"
            onClick={handleSubmitReply}
            disabled={!replyContent.trim()}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export function CommentsOverlay() {
  const { comments, addComment, addReply, resolveComment, deleteComment, isConnected } = useCollaborativeContext();
  const { user } = useAuth();
  const [isCommentMode, setIsCommentMode] = useState(false);
  const [selectedCommentId, setSelectedCommentId] = useState<string | null>(null);
  const [newCommentPos, setNewCommentPos] = useState<{ x: number; y: number } | null>(null);
  const [newCommentContent, setNewCommentContent] = useState('');

  const activeComment = comments.find(c => c.id === selectedCommentId);

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (!isCommentMode) return;
    
    // Don't trigger if clicking on existing comment or UI
    if ((e.target as HTMLElement).closest('.comment-ui')) return;

    // Calculate relative position
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setNewCommentPos({ x, y });
    setSelectedCommentId(null);
  };

  const handleCreateComment = () => {
    if (!newCommentContent.trim() || !newCommentPos) return;
    
    addComment(newCommentContent, newCommentPos);
    setNewCommentContent('');
    setNewCommentPos(null);
    setIsCommentMode(false); // Exit comment mode after posting? Or stay? Let's stay for now.
  };

  if (!isConnected) return null;

  return (
    <>
      {/* Toggle Button - Fixed Position */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2">
         <Button
          variant={isCommentMode ? "default" : "secondary"}
          size="icon"
          className={cn(
            "h-12 w-12 rounded-full shadow-lg transition-all",
            isCommentMode ? "bg-blue-600 hover:bg-blue-700 text-white" : "bg-white hover:bg-gray-50 text-gray-700"
          )}
          onClick={() => {
            setIsCommentMode(!isCommentMode);
            setNewCommentPos(null);
            setSelectedCommentId(null);
          }}
          title={isCommentMode ? "Exit Comment Mode (Esc)" : "Add Comments (C)"}
        >
          <MessageSquare className={cn("h-6 w-6", isCommentMode && "fill-current")} />
        </Button>
      </div>

      {/* Overlay Layer */}
      <div 
        className={cn(
          "absolute inset-0 z-40",
          isCommentMode ? "cursor-crosshair" : "pointer-events-none"
        )}
        onClick={handleCanvasClick}
      >
        {/* Existing Comments */}
        {comments.map((comment) => (
          <div key={comment.id} className="pointer-events-auto comment-ui">
            <CommentMarker
              comment={comment}
              isSelected={selectedCommentId === comment.id}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedCommentId(comment.id);
                setNewCommentPos(null);
              }}
            />
          </div>
        ))}

        {/* Active Thread Dialog */}
        {activeComment && (
          <div className="pointer-events-auto comment-ui">
            <CommentThread
              comment={activeComment}
              currentUser={user}
              onClose={() => setSelectedCommentId(null)}
              onReply={addReply}
              onResolve={resolveComment}
              onDelete={deleteComment}
            />
          </div>
        )}

        {/* New Comment Dialog */}
        {newCommentPos && (
          <div 
            className="absolute z-50 w-80 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 p-3 pointer-events-auto comment-ui"
            style={{
              left: newCommentPos.x,
              top: newCommentPos.y,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold">New Comment</span>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setNewCommentPos(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <Textarea
              value={newCommentContent}
              onChange={(e) => setNewCommentContent(e.target.value)}
              placeholder="Write a comment..."
              className="mb-2 min-h-[60px] text-sm"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleCreateComment();
                }
              }}
            />
            <div className="flex justify-end">
              <Button 
                size="sm" 
                onClick={handleCreateComment}
                disabled={!newCommentContent.trim()}
              >
                Post
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

import React, { createContext, useContext, useMemo, ReactNode } from 'react';
import { Comment, useRealtimeCollaboration } from '@/hooks/useRealtimeCollaboration';
import { useFormBuilder } from '@/lib/form-builder-context';
import { FormSchema } from '@/types/form-builder';
import { useAuth } from '@/lib/auth';

interface UserAwareness {
  id: number;
  name: string;
  color: string;
  cursor?: { x: number; y: number };
  selection?: string;
}

interface CollaborativeContextType {
  users: UserAwareness[];
  isConnected: boolean;
  isSynced: boolean;
  comments: Comment[];
  myId: number | null;
  updateMyPresence: (data: Partial<UserAwareness>) => void;
  broadcastSchemaUpdate: (schema: FormSchema) => void;
  addComment: (content: string, position: { x: number, y: number } | null, elementId?: string) => void;
  addReply: (commentId: string, content: string) => void;
  resolveComment: (commentId: string) => void;
  deleteComment: (commentId: string) => void;
}

const CollaborativeContext = createContext<CollaborativeContextType | null>(null);

export function CollaborativeProvider({ children }: { children: ReactNode }) {
  const { state, dispatch } = useFormBuilder();
  const { user } = useAuth();
  const isRemoteUpdate = React.useRef(false);
  
  // Get actual user name or fallback - use ref to prevent recreation
  const userNameRef = React.useRef<string | undefined>(undefined);
  
  React.useEffect(() => {
    if (user?.name) {
      userNameRef.current = user.name;
    } else if (user?.email) {
      userNameRef.current = user.email.split('@')[0];
    } else if (typeof window !== 'undefined') {
      const names = ['Alice', 'Bob', 'Charlie', 'Dave', 'Eve', 'Frank', 'Grace', 'Heidi'];
      userNameRef.current = names[Math.floor(Math.random() * names.length)];
    } else {
      userNameRef.current = 'Anonymous';
    }
  }, [user]);
  
  const userName = userNameRef.current || 'Anonymous';
  
  // Use the hook here - this will be the SINGLE source of truth for the connection
  // We use useCallback to create a stable callback that only recreates when necessary
  const onRemoteUpdate = React.useCallback((remoteSchema: FormSchema) => {
    isRemoteUpdate.current = true;
    dispatch({ type: 'REMOTE_UPDATE', payload: remoteSchema });
  }, [dispatch]);
  
  // Call the hook directly - hooks cannot be wrapped in useMemo
  // To prevent recreation, we only depend on formId, not the schema
  // The hook internally handles initial schema updates via refs
  const collaboration = useRealtimeCollaboration(
    state.formId || 'draft',
    state.schema,
    onRemoteUpdate,
    userNameRef.current
  );

  // Broadcast local changes
  React.useEffect(() => {
    if (isRemoteUpdate.current) {
      isRemoteUpdate.current = false;
      return;
    }
    // Ensure we have a schema and connection AND ARE SYNCED
    if (state.schema && collaboration.isConnected && collaboration.isSynced) {
        collaboration.broadcastSchemaUpdate(state.schema);
    }
  }, [state.schema, collaboration.isConnected, collaboration.isSynced]);

  // Track cursor movement and selection
  React.useEffect(() => {
    if (!collaboration.isConnected) return;

    // Throttle cursor updates
    let lastUpdate = 0;
    const handleMouseMove = (e: MouseEvent) => {
      const now = Date.now();
      if (now - lastUpdate > 50) { // 50ms throttle
        collaboration.updateMyPresence({
          cursor: { x: e.clientX, y: e.clientY }
        });
        lastUpdate = now;
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [collaboration.isConnected, collaboration.updateMyPresence]);

  // Track selection changes
  React.useEffect(() => {
    if (!collaboration.isConnected) return;
    
    if (state.selectedElement) {
      collaboration.updateMyPresence({ selection: state.selectedElement.id });
    } else {
      collaboration.updateMyPresence({ selection: undefined });
    }
  }, [state.selectedElement, collaboration.isConnected, collaboration.updateMyPresence]);

  return (
    <CollaborativeContext.Provider value={collaboration}>
      {children}
    </CollaborativeContext.Provider>
  );
}

export function useCollaborativeContext() {
  const context = useContext(CollaborativeContext);
  if (!context) {
    // Fallback for when provider is not present (e.g. during tests or isolation)
    return {
        users: [],
        isConnected: false,
        isSynced: false,
        comments: [],
        myId: null,
        updateMyPresence: () => {},
        broadcastSchemaUpdate: () => {},
        addComment: () => {},
        addReply: () => {},
        resolveComment: () => {},
        deleteComment: () => {}
    };
  }
  return context;
}

import { useEffect, useState, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { BACKEND_URL } from '@/lib/api';
import { FormSchema } from '@/types/form-builder';
import { randomColor } from '@/utils/randomColor';
import { v4 as uuidv4 } from '@/utils/uuid';

export interface UserAwareness {
  id: number;
  name: string;
  color: string;
  cursor?: { x: number; y: number };
  selection?: string; // ID of selected element
}

export interface CommentReply {
  id: string;
  userId: string;
  userName: string;
  content: string;
  timestamp: number;
}

export interface Comment {
  id: string;
  userId: string;
  userName: string;
  content: string;
  timestamp: number;
  position: { x: number; y: number } | null;
  elementId?: string;
  isResolved: boolean;
  replies: CommentReply[];
}

export const useRealtimeCollaboration = (
  formId: string,
  initialSchema: FormSchema,
  onRemoteUpdate: (schema: FormSchema) => void,
  userName: string = 'Anonymous'
) => {
  const [users, setUsers] = useState<UserAwareness[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isSynced, setIsSynced] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [myId, setMyId] = useState<number | null>(null);
  
  // Refs to hold Yjs instances and dependencies
  const ydocRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const isLocalUpdate = useRef(false);
  const onRemoteUpdateRef = useRef(onRemoteUpdate);
  const initialSchemaRef = useRef(initialSchema);
  const userNameRef = useRef(userName);

  // Update refs when dependencies change (not in main effect)
  useEffect(() => {
    onRemoteUpdateRef.current = onRemoteUpdate;
  }, [onRemoteUpdate]);

  useEffect(() => {
    initialSchemaRef.current = initialSchema;
  }, [initialSchema]);

  useEffect(() => {
    userNameRef.current = userName;
  }, [userName]);

  // Main connection effect - ONLY depends on formId to prevent recreation
  useEffect(() => {
    if (!formId) return;

    // 1. Initialize Yjs Doc
    const ydoc = new Y.Doc();
    ydocRef.current = ydoc;

    // 2. Initialize WebSocket Provider (Production Ready)
    const roomName = `test-grok-form-${formId}`;
    
    // Construct WebSocket URL from BACKEND_URL
    const wsBaseUrl = (() => {
      try {
        const url = new URL(BACKEND_URL);
        const wsProtocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
        // Ensure no trailing slash on host and add collaboration path
        return `${wsProtocol}//${url.host}/collaboration`;
      } catch (e) {
        console.error('Failed to parse BACKEND_URL for WebSocket:', BACKEND_URL, e);
        // Fallback to relative path if BACKEND_URL is invalid
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${wsProtocol}//${window.location.host}/collaboration`;
      }
    })();
    
    const wsUrl = `${wsBaseUrl}/${roomName}`;

    // console.log(`Connecting to Collaboration WS:`, { wsBaseUrl, roomName, wsUrl, BACKEND_URL });

    const provider = new WebsocketProvider(wsBaseUrl, roomName, ydoc, {
      connect: true,
      params: {
        v: '1.0.0'
      }
    });
    providerRef.current = provider;

    // 3. Set up Awareness (Presence)
    const awareness = provider.awareness;
    setMyId(awareness.clientID);

    const myColor = randomColor({ luminosity: 'dark' });
    
    awareness.setLocalState({
      id: awareness.clientID,
      name: userNameRef.current,
      color: myColor,
      cursor: null,
      selection: null
    });

    awareness.on('change', () => {
      const states = Array.from(awareness.getStates().values()) as UserAwareness[];
      setUsers(states);
    });

    provider.on('status', (event: any) => {
      // console.log('Collaboration WS Status:', event.status);
      setIsConnected(event.status === 'connected');
    });

    provider.on('connection-error', (event: any) => {
      console.error('Collaboration WS Connection Error:', {
        type: event.type,
        target: event.target?.url,
        timestamp: new Date().toISOString(),
        readyState: event.target?.readyState,
        wsUrl
      });
      setIsConnected(false);
    });
    
    provider.on('connection-close', (event: any) => {
      // console.log('Collaboration WS Closed:', event);
      setIsConnected(false);
    });

    // 4. Set up Data Sync
    const ySchemaMap = ydoc.getMap('form-data');
    const yCommentsArray = ydoc.getArray<Comment>('comments');
    
    // Handle initial sync
    provider.on('sync', (synced: boolean) => {
      setIsSynced(synced);
      if (synced) {
        if (!ySchemaMap.has('schema')) {
          // Initialize if empty
          ySchemaMap.set('schema', initialSchemaRef.current);
        } else {
          // Load existing schema
          const remoteSchema = ySchemaMap.get('schema') as FormSchema;
          if (remoteSchema) {
            onRemoteUpdateRef.current(remoteSchema);
          }
        }
      }
    });

    // Cleanup function
    return () => {
      // console.log('Cleaning up Collaboration WS connection');
      if (providerRef.current) {
        providerRef.current.disconnect();
        providerRef.current.destroy();
        providerRef.current = null;
      }
      if (ydocRef.current) {
        ydocRef.current.destroy();
        ydocRef.current = null;
      }
      setIsConnected(false);
      setIsSynced(false);
      setUsers([]);
    };

    // Listen for remote changes
    ySchemaMap.observe(() => {
      if (isLocalUpdate.current) return;

      const remoteSchema = ySchemaMap.get('schema') as FormSchema;
      if (remoteSchema) {
        // console.log('Remote update received', remoteSchema);
        // Optimization: We could check against local state here, but we delegate to the callback/reducer
        onRemoteUpdateRef.current(remoteSchema);
      }
    });

    // Listen for comment changes
    yCommentsArray.observe(() => {
      setComments(yCommentsArray.toArray());
    });
    
    // Initial load of comments
    setComments(yCommentsArray.toArray());

    return () => {
      provider.disconnect();
      ydoc.destroy();
    };
  }, [formId]);

  // Update local awareness
  const updateMyPresence = useCallback((data: Partial<UserAwareness>) => {
    if (!providerRef.current) return;
    const awareness = providerRef.current.awareness;
    awareness.setLocalState({
      ...awareness.getLocalState(),
      ...data
    });
  }, []);

  // Broadcast local schema changes
  const broadcastSchemaUpdate = useCallback((newSchema: FormSchema) => {
    if (!ydocRef.current) return;
    
    const ySchemaMap = ydocRef.current.getMap('form-data');
    const currentYSchema = ySchemaMap.get('schema');

    // Deep equality check to avoid loops
    if (JSON.stringify(currentYSchema) === JSON.stringify(newSchema)) {
      return;
    }
    
    // We set the flag so the observer ignores this change
    isLocalUpdate.current = true;
    try {
      ySchemaMap.set('schema', newSchema);
    } finally {
      isLocalUpdate.current = false;
    }
  }, []);

  // Comment actions
  const addComment = useCallback((content: string, position: { x: number, y: number } | null, elementId?: string) => {
    if (!ydocRef.current) return;
    const yCommentsArray = ydocRef.current.getArray<Comment>('comments');
    
    const newComment: Comment = {
      id: uuidv4(),
      userId: providerRef.current?.awareness.clientID.toString() || 'unknown',
      userName: userNameRef.current,
      content,
      timestamp: Date.now(),
      position,
      elementId,
      isResolved: false,
      replies: []
    };

    yCommentsArray.push([newComment]);
  }, []);

  const addReply = useCallback((commentId: string, content: string) => {
    if (!ydocRef.current) return;
    const yCommentsArray = ydocRef.current.getArray<Comment>('comments');
    
    const index = yCommentsArray.toArray().findIndex(c => c.id === commentId);
    if (index !== -1) {
      const comment = yCommentsArray.get(index);
      const newReply: CommentReply = {
        id: uuidv4(),
        userId: providerRef.current?.awareness.clientID.toString() || 'unknown',
        userName: userNameRef.current,
        content,
        timestamp: Date.now()
      };
      
      // Yjs doesn't support partial updates well on plain objects inside arrays
      // We have to replace the item or use a Y.Map structure for comments if we want granular updates
      // For simplicity with this array structure, we'll replace the comment
      const updatedComment = {
        ...comment,
        replies: [...comment.replies, newReply]
      };
      
      ydocRef.current.transact(() => {
        yCommentsArray.delete(index, 1);
        yCommentsArray.insert(index, [updatedComment]);
      });
    }
  }, []);

  const resolveComment = useCallback((commentId: string) => {
    if (!ydocRef.current) return;
    const yCommentsArray = ydocRef.current.getArray<Comment>('comments');
    
    const index = yCommentsArray.toArray().findIndex(c => c.id === commentId);
    if (index !== -1) {
      const comment = yCommentsArray.get(index);
      const updatedComment = {
        ...comment,
        isResolved: !comment.isResolved
      };
      
      ydocRef.current.transact(() => {
        yCommentsArray.delete(index, 1);
        yCommentsArray.insert(index, [updatedComment]);
      });
    }
  }, []);

  const deleteComment = useCallback((commentId: string) => {
    if (!ydocRef.current) return;
    const yCommentsArray = ydocRef.current.getArray<Comment>('comments');
    
    const index = yCommentsArray.toArray().findIndex(c => c.id === commentId);
    if (index !== -1) {
      yCommentsArray.delete(index, 1);
    }
  }, []);

  return {
    users,
    isConnected,
    isSynced,
    comments,
    updateMyPresence,
    broadcastSchemaUpdate,
    addComment,
    addReply,
    resolveComment,
    deleteComment,
    myId
  };
};

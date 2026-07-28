import { useEffect, useState, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { BACKEND_URL } from '@/lib/api';
import { FormSchema } from '@/types/form-builder';
import { randomColor } from '@/utils/randomColor';
import { formsApi, RawComment } from '@/lib/forms-service';

// Order-independent structural equality. JSON.stringify-based comparison looks equal
// content but different key order (e.g. an object round-tripped through Yjs's Y.Map
// storage) as different, which defeats a loop guard built on it: broadcast -> observed as
// "changed" remotely -> re-applied locally -> re-broadcast -> ad infinitum ("Maximum update
// depth exceeded"). This never uses key order, only actual value equality.
function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, i) => deepEqual(item, b[i]));
  }

  const aKeys = Object.keys(a as Record<string, unknown>);
  const bKeys = Object.keys(b as Record<string, unknown>);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every(key =>
    Object.prototype.hasOwnProperty.call(b, key) &&
    deepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])
  );
}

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

// The database is the source of truth for comments (see comment.service.ts on the backend) -
// Yjs is only used to broadcast already-persisted comments to currently-connected peers in
// real time. This adapts the REST response shape to the flatter one the UI already expects.
function rawCommentToComment(raw: RawComment): Comment {
  return {
    id: raw.id,
    userId: raw.userId,
    userName: raw.user?.name || raw.user?.email || 'Unknown',
    content: raw.content,
    timestamp: new Date(raw.createdAt).getTime(),
    position: raw.position,
    elementId: raw.elementId || undefined,
    isResolved: raw.isResolved,
    replies: (raw.replies || []).map(r => ({
      id: r.id,
      userId: r.userId,
      userName: r.user?.name || r.user?.email || 'Unknown',
      content: r.content,
      timestamp: new Date(r.createdAt).getTime()
    }))
  };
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

        // Comments are persisted in the database, not in the Yjs doc itself (the collab
        // room and everything in it is destroyed the moment the last peer disconnects - see
        // comment.service.ts). Load them from the API and seed the shared array so every
        // currently-connected peer sees the same comments without each hitting the API
        // separately. Only seed if empty so we don't duplicate comments another peer already
        // seeded moments earlier.
        formsApi.getComments(formId).then(raw => {
          if (yCommentsArray.length === 0 && raw.length > 0) {
            yCommentsArray.push(raw.map(rawCommentToComment));
          } else if (yCommentsArray.length === 0) {
            setComments([]);
          }
        }).catch(err => {
          console.error('Failed to load persisted comments:', err);
        });
      }
    });

    // Listen for remote changes
    ySchemaMap.observe(() => {
      if (isLocalUpdate.current) return;

      const remoteSchema = ySchemaMap.get('schema') as FormSchema;
      if (remoteSchema) {
        onRemoteUpdateRef.current(remoteSchema);
      }
    });

    // Listen for comment changes
    yCommentsArray.observe(() => {
      setComments(yCommentsArray.toArray());
    });

    // Initial load of comments
    setComments(yCommentsArray.toArray());

    // Cleanup function
    return () => {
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

    // Deep equality check to avoid loops. Must be order-independent (see deepEqual comment) —
    // a JSON.stringify comparison here previously caused an infinite broadcast/observe loop.
    if (deepEqual(currentYSchema, newSchema)) {
      return;
    }

    // We set the flag so the observer ignores this change
    isLocalUpdate.current = true;
    try {
      // Yjs requires non-shared-type values to satisfy `value equals JSON.parse(JSON.stringify(value))`
      // (https://docs.yjs.dev/api/shared-types/y.map). Form fields routinely carry literal `undefined`
      // properties (e.g. addField() sets `dataType: undefined` for many field types) - JSON.stringify
      // drops those keys while the live object still has them, violating that constraint. Round-tripping
      // through JSON before storing strips them so the value Yjs actually persists/replicates is one
      // remote peers can correctly decode and observe changes on.
      ySchemaMap.set('schema', JSON.parse(JSON.stringify(newSchema)));
    } finally {
      isLocalUpdate.current = false;
    }
  }, []);

  // Comment actions - the database is the source of truth (see comment.service.ts on the
  // backend); every action persists via REST first, then pushes the canonical persisted
  // record into the Yjs array purely to notify other currently-connected peers instantly.
  // If the REST call fails, the Yjs array is left untouched so no unpersisted comment is
  // ever shown/broadcast as if it were real.
  const addComment = useCallback(async (content: string, position: { x: number, y: number } | null, elementId?: string) => {
    if (!ydocRef.current) return;
    const yCommentsArray = ydocRef.current.getArray<Comment>('comments');

    try {
      const raw = await formsApi.createComment(formId, { content, position, elementId });
      yCommentsArray.push([rawCommentToComment(raw)]);
    } catch (err) {
      console.error('Failed to create comment:', err);
    }
  }, [formId]);

  const addReply = useCallback(async (commentId: string, content: string) => {
    if (!ydocRef.current) return;
    const yCommentsArray = ydocRef.current.getArray<Comment>('comments');

    try {
      const raw = await formsApi.addCommentReply(formId, commentId, content);
      const updatedComment = rawCommentToComment(raw);
      const index = yCommentsArray.toArray().findIndex(c => c.id === commentId);
      if (index !== -1) {
        ydocRef.current.transact(() => {
          yCommentsArray.delete(index, 1);
          yCommentsArray.insert(index, [updatedComment]);
        });
      } else {
        yCommentsArray.push([updatedComment]);
      }
    } catch (err) {
      console.error('Failed to add reply:', err);
    }
  }, [formId]);

  const resolveComment = useCallback(async (commentId: string) => {
    if (!ydocRef.current) return;
    const yCommentsArray = ydocRef.current.getArray<Comment>('comments');

    try {
      const raw = await formsApi.toggleCommentResolve(formId, commentId);
      const updatedComment = rawCommentToComment(raw);
      const index = yCommentsArray.toArray().findIndex(c => c.id === commentId);
      if (index !== -1) {
        ydocRef.current.transact(() => {
          yCommentsArray.delete(index, 1);
          yCommentsArray.insert(index, [updatedComment]);
        });
      } else {
        yCommentsArray.push([updatedComment]);
      }
    } catch (err) {
      console.error('Failed to resolve comment:', err);
    }
  }, [formId]);

  const deleteComment = useCallback(async (commentId: string) => {
    if (!ydocRef.current) return;
    const yCommentsArray = ydocRef.current.getArray<Comment>('comments');

    try {
      await formsApi.deleteComment(formId, commentId);
      const index = yCommentsArray.toArray().findIndex(c => c.id === commentId);
      if (index !== -1) {
        yCommentsArray.delete(index, 1);
      }
    } catch (err) {
      console.error('Failed to delete comment:', err);
    }
  }, [formId]);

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

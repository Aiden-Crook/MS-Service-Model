import { Server } from 'http';
import { WebSocketServer } from 'ws';
import { setupWSConnection } from '../lib/yjs-websocket-server';
import { logger } from '../utils/logger';

export class SignalingService {
  private static instance: SignalingService;
  private wss: WebSocketServer | null = null;

  private constructor() {}

  public static getInstance(): SignalingService {
    if (!SignalingService.instance) {
      SignalingService.instance = new SignalingService();
    }
    return SignalingService.instance;
  }

  public isHealthy(): boolean {
    return this.wss !== null;
  }

  public initialize(server: Server) {
    if (this.wss) {
      logger.info('WebSocket server already initialized');
      return;
    }

    this.wss = new WebSocketServer({ 
      noServer: true, // Handle upgrade manually
      // path: '/collaboration' // Removed to allow dynamic paths if needed, or handled in upgrade
    });

    // We need to attach to the server's upgrade event
    server.on('upgrade', (request, socket, head) => {
      logger.info(`WebSocket upgrade request: ${request.url}`);
      // Accept any path starting with /collaboration (handling potential double slashes)
      const normalizedUrl = request.url?.replace(/\/{2,}/g, '/') || '';
      if (normalizedUrl.startsWith('/collaboration')) {
        this.wss?.handleUpgrade(request, socket, head, (ws) => {
          this.wss?.emit('connection', ws, request);
        });
      } else {
        logger.warn(`WebSocket upgrade rejected - path does not start with /collaboration: ${request.url}`);
        socket.destroy();
      }
    });

    this.wss.on('connection', (ws, req) => {
      const url = new URL(req.url || '', `http://${req.headers.host}`);
      logger.info(`WebSocket connection established: ${url.pathname}`);
      // y-websocket usually appends the room name to the path like /collaboration/room-name
      // OR it uses the 'room' query parameter.
      // Let's support both.

      let roomName = url.searchParams.get('room');

      if (!roomName) {
        // Try to extract from path: /collaboration/room-name
        // Robust splitting to handle double slashes or extra segments
        const pathParts = url.pathname.split('/').filter(p => p.length > 0);
        // pathParts should look like ['collaboration', 'room-name']
        const collabIndex = pathParts.indexOf('collaboration');
        
        if (collabIndex !== -1 && pathParts.length > collabIndex + 1) {
          roomName = pathParts[collabIndex + 1];
        }
      }

      roomName = roomName || 'default-room';
      logger.info(`Room name extracted: ${roomName}`);

      // Use y-websocket's built-in connection handler
      // This handles the Yjs protocol syncing and awareness
      setupWSConnection(ws, req, { docName: roomName });
    });

    logger.info('WebSocket signaling server initialized at /collaboration');
  }
}

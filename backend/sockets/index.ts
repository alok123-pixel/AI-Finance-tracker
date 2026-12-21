import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { authenticateSocket, type SocketUserContext } from './socket.auth.js';
import { emitAdminActivity } from './socket.emitter.js';
import {
  ADMIN_MONITOR_ROOM,
  SOCKET_EVENTS,
  getUserRoom,
  roomSubscriptionSchema,
} from './socket.events.js';
import { registerUserSocket, unregisterUserSocket } from './socket.state.js';

let ioInstance: SocketIOServer | null = null;

function isAuthorizedRoom(user: SocketUserContext, room: string): boolean {
  if (room === getUserRoom(user.userId)) {
    return true;
  }
  if (room === ADMIN_MONITOR_ROOM && user.role === 'admin') {
    return true;
  }
  return false;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  if (ioInstance) {
    return ioInstance;
  }

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    },
    pingTimeout: 20_000,
    pingInterval: 25_000,
  });

  io.use((socket, next) => {
    void authenticateSocket(socket, next);
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as SocketUserContext | undefined;
    if (!user) {
      socket.disconnect(true);
      return;
    }

    const ownRoom = getUserRoom(user.userId);
    const joinedRooms: string[] = [ownRoom];

    void socket.join(ownRoom);
    if (user.role === 'admin') {
      void socket.join(ADMIN_MONITOR_ROOM);
      joinedRooms.push(ADMIN_MONITOR_ROOM);
    }

    registerUserSocket(user.userId, socket.id);

    socket.emit(SOCKET_EVENTS.SESSION_READY, {
      userId: user.userId,
      role: user.role,
      rooms: joinedRooms,
      timestamp: new Date().toISOString(),
    });

    emitAdminActivity('connection');

    socket.on(SOCKET_EVENTS.ROOM_SUBSCRIBE, (rawPayload: unknown) => {
      const parsed = roomSubscriptionSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit(SOCKET_EVENTS.SOCKET_ERROR, {
          message: 'Invalid room subscription payload',
        });
        return;
      }

      const { room } = parsed.data;
      if (!isAuthorizedRoom(user, room)) {
        socket.emit(SOCKET_EVENTS.SOCKET_ERROR, {
          message: 'Unauthorized room subscription',
          room,
        });
        return;
      }

      void socket.join(room);
    });

    socket.on(SOCKET_EVENTS.ROOM_UNSUBSCRIBE, (rawPayload: unknown) => {
      const parsed = roomSubscriptionSchema.safeParse(rawPayload);
      if (!parsed.success) {
        socket.emit(SOCKET_EVENTS.SOCKET_ERROR, {
          message: 'Invalid room unsubscription payload',
        });
        return;
      }

      void socket.leave(parsed.data.room);
    });

    socket.on('disconnect', () => {
      unregisterUserSocket(user.userId, socket.id);
      emitAdminActivity('connection');
    });
  });

  ioInstance = io;
  return io;
}

export function getIO(): SocketIOServer | null {
  return ioInstance;
}

export async function closeSocketServer(): Promise<void> {
  if (!ioInstance) return;
  const io = ioInstance;
  ioInstance = null;
  await new Promise<void>((resolve) => {
    io.close(() => resolve());
  });
}

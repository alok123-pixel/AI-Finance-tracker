import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '../api/client';
import type {
  AdminActivityEvent,
  PlatformAnnouncementEvent,
  TriggeredBudgetAlert,
} from '../types/api.types';
import { useAuth } from './AuthContext';

export interface RealtimeAlertNotification {
  eventId: string;
  alert: TriggeredBudgetAlert;
  timestamp: string;
}

interface DashboardRefreshSignal {
  count: number;
  reason?: string;
  timestamp?: string;
}

interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
  dashboardRefresh: DashboardRefreshSignal;
  realtimeAlerts: RealtimeAlertNotification[];
  announcements: PlatformAnnouncementEvent[];
  adminActivity: AdminActivityEvent | null;
  dismissAlert: (eventId: string) => void;
  dismissAnnouncement: (eventId: string) => void;
}

const SocketContext = createContext<SocketContextValue | undefined>(undefined);

export function SocketProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, accessToken } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [dashboardRefresh, setDashboardRefresh] = useState<DashboardRefreshSignal>({
    count: 0,
  });
  const [realtimeAlerts, setRealtimeAlerts] = useState<RealtimeAlertNotification[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncementEvent[]>([]);
  const [adminActivity, setAdminActivity] = useState<AdminActivityEvent | null>(null);

  const seenEventsRef = useRef<Set<string>>(new Set());

  const recordUniqueEvent = useCallback((eventId?: string): boolean => {
    if (!eventId) return true;
    if (seenEventsRef.current.has(eventId)) return false;
    seenEventsRef.current.add(eventId);
    if (seenEventsRef.current.size > 200) {
      const oldest = seenEventsRef.current.values().next().value;
      if (oldest) seenEventsRef.current.delete(oldest);
    }
    return true;
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      setSocket(null);
      setIsConnected(false);
      return;
    }

    const client = io(API_BASE_URL, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
    });

    client.on('connect', () => setIsConnected(true));
    client.on('disconnect', () => setIsConnected(false));

    client.on(
      'dashboard:refresh',
      (payload: { eventId?: string; reason?: string; timestamp?: string }) => {
        if (!recordUniqueEvent(payload?.eventId)) return;
        setDashboardRefresh((prev) => ({
          count: prev.count + 1,
          reason: payload?.reason,
          timestamp: payload?.timestamp,
        }));
      }
    );

    client.on(
      'budget:threshold_alert',
      (payload: RealtimeAlertNotification) => {
        if (!recordUniqueEvent(payload?.eventId)) return;
        setRealtimeAlerts((prev) => [payload, ...prev].slice(0, 20));
      }
    );

    client.on('platform:announcement', (payload: PlatformAnnouncementEvent) => {
      if (!recordUniqueEvent(payload?.eventId)) return;
      setAnnouncements((prev) => [payload, ...prev].slice(0, 10));
    });

    client.on('admin:activity', (payload: AdminActivityEvent) => {
      if (!recordUniqueEvent(payload?.eventId)) return;
      setAdminActivity(payload);
    });

    setSocket(client);

    return () => {
      client.disconnect();
      setIsConnected(false);
      setSocket(null);
    };
  }, [isAuthenticated, accessToken, recordUniqueEvent]);

  const dismissAlert = useCallback((eventId: string) => {
    setRealtimeAlerts((prev) => prev.filter((item) => item.eventId !== eventId));
  }, []);

  const dismissAnnouncement = useCallback((eventId: string) => {
    setAnnouncements((prev) => prev.filter((item) => item.eventId !== eventId));
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        dashboardRefresh,
        realtimeAlerts,
        announcements,
        adminActivity,
        dismissAlert,
        dismissAnnouncement,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket(): SocketContextValue {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error('useSocket must be used inside a SocketProvider');
  }
  return ctx;
}

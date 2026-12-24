import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import { fetchUserAnnouncements } from '../api/auth.api';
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
  allAnnouncements: PlatformAnnouncementEvent[];
  adminActivity: AdminActivityEvent | null;
  dismissAlert: (eventId: string) => void;
  dismissAnnouncement: (eventId: string) => void;
  refreshAnnouncements: () => Promise<void>;
}

const DISMISSED_ANN_KEY = 'fintrack_dismissed_announcements';

function readDismissedAnnouncementIds(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_ANN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

const SocketContext = createContext<SocketContextValue | undefined>(undefined);

export function SocketProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, accessToken, user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [dashboardRefresh, setDashboardRefresh] = useState<DashboardRefreshSignal>({
    count: 0,
  });
  const [realtimeAlerts, setRealtimeAlerts] = useState<RealtimeAlertNotification[]>([]);
  const [allAnnouncements, setAllAnnouncements] = useState<PlatformAnnouncementEvent[]>([]);
  const [dismissedAnnouncementIds, setDismissedAnnouncementIds] = useState<string[]>(
    () => readDismissedAnnouncementIds()
  );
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

  const refreshAnnouncements = useCallback(async () => {
    if (!isAuthenticated || !accessToken) {
      setAllAnnouncements([]);
      return;
    }

    try {
      const res = await fetchUserAnnouncements();
      const mapped: PlatformAnnouncementEvent[] = res.data.announcements.map((a) => ({
        eventId: a._id,
        title: a.title,
        message: a.message,
        targetRole: a.targetRole,
        timestamp: a.createdAt,
      }));

      setAllAnnouncements((prev) => {
        const merged = new Map<string, PlatformAnnouncementEvent>();
        for (const item of mapped) {
          merged.set(item.eventId, item);
          seenEventsRef.current.add(item.eventId);
        }
        for (const item of prev) {
          if (!merged.has(item.eventId)) {
            merged.set(item.eventId, item);
          }
        }
        return Array.from(merged.values()).sort(
          (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
        );
      });
    } catch {
      // Ignore silent background fetch failures
    }
  }, [isAuthenticated, accessToken]);

  useEffect(() => {
    void refreshAnnouncements();
  }, [refreshAnnouncements]);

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
      const userRole = user?.role || 'user';
      if (
        payload?.targetRole &&
        payload.targetRole !== 'all' &&
        payload.targetRole !== userRole
      ) {
        return;
      }
      if (!recordUniqueEvent(payload?.eventId)) return;
      setAllAnnouncements((prev) => [payload, ...prev].slice(0, 20));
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
  }, [isAuthenticated, accessToken, user?.role, recordUniqueEvent]);

  const dismissAlert = useCallback((eventId: string) => {
    setRealtimeAlerts((prev) => prev.filter((item) => item.eventId !== eventId));
  }, []);

  const dismissAnnouncement = useCallback((eventId: string) => {
    setDismissedAnnouncementIds((prev) => {
      if (prev.includes(eventId)) return prev;
      const next = [eventId, ...prev].slice(0, 50);
      try {
        localStorage.setItem(DISMISSED_ANN_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }, []);

  const announcements = useMemo(() => {
    const dismissedSet = new Set(dismissedAnnouncementIds);
    return allAnnouncements.filter((item) => !dismissedSet.has(item.eventId));
  }, [allAnnouncements, dismissedAnnouncementIds]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        isConnected,
        dashboardRefresh,
        realtimeAlerts,
        announcements,
        allAnnouncements,
        adminActivity,
        dismissAlert,
        dismissAnnouncement,
        refreshAnnouncements,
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

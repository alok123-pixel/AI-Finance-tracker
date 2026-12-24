import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { io } from 'socket.io-client';
import { loginAdminPortal } from '../api/admin.api';
import {
  API_BASE_URL,
  adminApiRequest,
  registerAdminSessionExpiredHandler,
  registerAdminTokenRefreshedHandler,
} from '../api/client';
import type { AdminActivityEvent, ApiResponse, User } from '../types/api.types';
import { adminTokenStorage } from '../utils/storage';

interface AdminAuthContextValue {
  adminUser: User | null;
  adminAccessToken: string | null;
  isAdminAuthenticated: boolean;
  isLoading: boolean;
  isAdminSocketConnected: boolean;
  adminActivity: AdminActivityEvent | null;
  adminLogin: (payload: { email: string; password: string }) => Promise<User>;
  adminLogout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [adminUser, setAdminUser] = useState<User | null>(() =>
    adminTokenStorage.getUser()
  );
  const [adminAccessToken, setAdminAccessToken] = useState<string | null>(() =>
    adminTokenStorage.getAccessToken()
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isAdminSocketConnected, setIsAdminSocketConnected] = useState(false);
  const [adminActivity, setAdminActivity] = useState<AdminActivityEvent | null>(null);

  const clearAdminSession = useCallback(() => {
    adminTokenStorage.clear();
    setAdminUser(null);
    setAdminAccessToken(null);
    setAdminActivity(null);
  }, []);

  const verifyAdminSession = useCallback(async () => {
    const token = adminTokenStorage.getAccessToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const res = await adminApiRequest<ApiResponse<{ user: User }>>(
        '/api/users/me'
      );
      if (res.data.user.role !== 'admin') {
        clearAdminSession();
        return;
      }
      setAdminUser(res.data.user);
      setAdminAccessToken(adminTokenStorage.getAccessToken());
      adminTokenStorage.setUser(res.data.user);
    } catch {
      clearAdminSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearAdminSession]);

  useEffect(() => {
    registerAdminSessionExpiredHandler(clearAdminSession);
    registerAdminTokenRefreshedHandler((newToken) => setAdminAccessToken(newToken));
    void verifyAdminSession();
  }, [clearAdminSession, verifyAdminSession]);

  // Isolated Admin-only Socket.IO connection (completely separate from user session socket)
  useEffect(() => {
    if (!adminUser || adminUser.role !== 'admin' || !adminAccessToken) {
      setIsAdminSocketConnected(false);
      return;
    }

    const socket = io(API_BASE_URL, {
      auth: { token: adminAccessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
    });

    socket.on('connect', () => setIsAdminSocketConnected(true));
    socket.on('disconnect', () => setIsAdminSocketConnected(false));
    socket.on('admin:activity', (payload: AdminActivityEvent) => {
      setAdminActivity(payload);
    });

    return () => {
      socket.disconnect();
      setIsAdminSocketConnected(false);
    };
  }, [adminUser, adminAccessToken]);

  const adminLogin = useCallback(
    async (payload: { email: string; password: string }): Promise<User> => {
      const res = await loginAdminPortal(payload);
      if (res.data.user.role !== 'admin') {
        throw new Error('Administrator privileges required.');
      }

      adminTokenStorage.setTokens(res.data.accessToken, res.data.refreshToken);
      adminTokenStorage.setUser(res.data.user);
      setAdminAccessToken(res.data.accessToken);
      setAdminUser(res.data.user);
      return res.data.user;
    },
    []
  );

  const adminLogout = useCallback(async () => {
    const refreshToken = adminTokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await adminApiRequest('/api/auth/logout', {
          method: 'POST',
          body: { refreshToken },
          skipAuth: true,
        });
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      clearAdminSession();
    }
  }, [clearAdminSession]);

  return (
    <AdminAuthContext.Provider
      value={{
        adminUser,
        adminAccessToken,
        isAdminAuthenticated: Boolean(
          adminUser && adminUser.role === 'admin' && adminAccessToken
        ),
        isLoading,
        isAdminSocketConnected,
        adminActivity,
        adminLogin,
        adminLogout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside an AdminAuthProvider');
  }
  return ctx;
}

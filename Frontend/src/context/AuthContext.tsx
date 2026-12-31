import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  apiRequest,
  registerSessionExpiredHandler,
  registerTokenRefreshedHandler,
} from '../api/client';
import type { ApiResponse, User } from '../types/api.types';
import { clearAllCache } from '../utils/apiCache';
import { tokenStorage } from '../utils/storage';

interface LoginPayload {
  email: string;
  password: string;
}

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  currency?: string;
}

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<{ message: string; user: User }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateLocalUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => tokenStorage.getUser());
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    tokenStorage.getAccessToken()
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    clearAllCache();
    setUser(null);
    setAccessToken(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const res = await apiRequest<ApiResponse<{ user: User }>>('/api/users/me');
      setUser(res.data.user);
      setAccessToken(tokenStorage.getAccessToken());
      tokenStorage.setUser(res.data.user);
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    registerSessionExpiredHandler(clearSession);
    registerTokenRefreshedHandler((newToken) => setAccessToken(newToken));
    void refreshProfile();
  }, [clearSession, refreshProfile]);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const res = await apiRequest<
      ApiResponse<{ user: User; accessToken: string; refreshToken: string }>
    >('/api/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });

    tokenStorage.setTokens(res.data.accessToken, res.data.refreshToken);
    tokenStorage.setUser(res.data.user);
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await apiRequest<ApiResponse<{ user: User }>>('/api/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
    return {
      message: res.message || 'Registration successful',
      user: res.data.user,
    };
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await apiRequest('/api/auth/logout', {
          method: 'POST',
          body: { refreshToken },
          skipAuth: true,
        });
      }
    } catch {
      // Ignore network errors on logout
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateLocalUser = useCallback((updatedUser: User) => {
    setUser(updatedUser);
    tokenStorage.setUser(updatedUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        isAuthenticated: Boolean(user && accessToken),
        isLoading,
        login,
        register,
        logout,
        refreshProfile,
        updateLocalUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}

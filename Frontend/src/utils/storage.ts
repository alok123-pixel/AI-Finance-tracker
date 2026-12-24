import type { User } from '../types/api.types';

export interface TokenStorage {
  getAccessToken(): string | null;
  getRefreshToken(): string | null;
  setTokens(accessToken: string, refreshToken: string): void;
  getUser(): User | null;
  setUser(user: User): void;
  clear(): void;
}

function createTokenStorage(prefix: string): TokenStorage {
  const accessKey = `${prefix}_access_token`;
  const refreshKey = `${prefix}_refresh_token`;
  const userKey = `${prefix}_user`;

  return {
    getAccessToken() {
      return localStorage.getItem(accessKey);
    },
    getRefreshToken() {
      return localStorage.getItem(refreshKey);
    },
    setTokens(accessToken: string, refreshToken: string) {
      localStorage.setItem(accessKey, accessToken);
      localStorage.setItem(refreshKey, refreshToken);
    },
    getUser() {
      const raw = localStorage.getItem(userKey);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as User;
      } catch {
        return null;
      }
    },
    setUser(user: User) {
      localStorage.setItem(userKey, JSON.stringify(user));
    },
    clear() {
      localStorage.removeItem(accessKey);
      localStorage.removeItem(refreshKey);
      localStorage.removeItem(userKey);
    },
  };
}

export const tokenStorage = createTokenStorage('fintrack');
export const adminTokenStorage = createTokenStorage('fintrack_admin');

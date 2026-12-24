import { apiRequest } from './client';
import type {
  AnnouncementItem,
  ApiResponse,
  NotificationPrefs,
  User,
} from '../types/api.types';

export function verifyEmailWithOtp(payload: { email: string; otp: string }) {
  return apiRequest<ApiResponse<{ user: User }>>('/api/auth/verify-email', {
    method: 'POST',
    body: payload,
    skipAuth: true,
  });
}

export function verifyEmailWithToken(token: string) {
  return apiRequest<ApiResponse<{ user: User }>>(
    `/api/auth/verify-email?token=${encodeURIComponent(token)}`,
    {
      method: 'GET',
      skipAuth: true,
    }
  );
}

export function resendVerificationEmail(email: string) {
  return apiRequest<ApiResponse<Record<string, never>>>(
    '/api/auth/resend-verification',
    {
      method: 'POST',
      body: { email },
      skipAuth: true,
    }
  );
}

export function requestPasswordReset(email: string) {
  return apiRequest<ApiResponse<Record<string, never>>>(
    '/api/auth/forgot-password',
    {
      method: 'POST',
      body: { email },
      skipAuth: true,
    }
  );
}

export function resetPasswordWithToken(payload: {
  token: string;
  newPassword: string;
}) {
  return apiRequest<ApiResponse<Record<string, never>>>(
    '/api/auth/reset-password',
    {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }
  );
}

export function updateMyProfile(payload: {
  name?: string;
  currency?: string;
  phone?: string;
  notificationPrefs?: Partial<NotificationPrefs>;
}) {
  return apiRequest<ApiResponse<{ user: User }>>('/api/users/me', {
    method: 'PATCH',
    body: payload,
  });
}

export function changeMyPassword(payload: {
  currentPassword: string;
  newPassword: string;
}) {
  return apiRequest<ApiResponse<Record<string, never>>>(
    '/api/users/me/password',
    {
      method: 'PATCH',
      body: payload,
    }
  );
}

export function fetchUserAnnouncements() {
  return apiRequest<ApiResponse<{ announcements: AnnouncementItem[] }>>(
    '/api/users/announcements'
  );
}

export function uploadMyAvatar(file: File) {
  const formData = new FormData();
  formData.append('avatar', file);
  return apiRequest<ApiResponse<{ user: User }>>('/api/users/me/avatar', {
    method: 'POST',
    body: formData,
  });
}

export function removeMyAvatar() {
  return apiRequest<ApiResponse<{ user: User }>>('/api/users/me/avatar', {
    method: 'DELETE',
  });
}

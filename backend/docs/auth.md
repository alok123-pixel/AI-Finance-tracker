# Auth API Documentation (`US-01` – `US-04`, `US-27`, `US-28`)

**Base Path:** `/api/auth`  
**Swagger Tag:** `Auth`  
**Rate Limiting:** `authRateLimiter` (25 requests / 15 min per IP) applies to register, verify-email, resend-verification, login, forgot-password, and reset-password.

---

## 1. Register User
`POST /api/auth/register`

### Request Body
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "Password123",
  "currency": "USD"
}
```

### Sample Results
**201 Created**
```json
{
  "success": true,
  "message": "Registration successful. Please check your email to verify your account.",
  "data": {
    "user": {
      "id": "675f1a2b3c4d5e6f7a8b9c0d",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "user",
      "status": "active",
      "isEmailVerified": false,
      "currency": "USD",
      "notificationPrefs": {
        "emailBudgetAlerts": true,
        "emailMonthlySummary": true,
        "realtimeAlerts": true
      }
    }
  }
}
```
**409 Conflict:** `{ "success": false, "message": "An account with this email already exists" }`

---

## 2. Verify Email (OTP or Token)
`POST /api/auth/verify-email`

### Request Body (Option A — OTP)
```json
{
  "email": "john@example.com",
  "otp": "123456"
}
```

### Request Body (Option B — Token)
```json
{
  "token": "raw_verification_token_hex"
}
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "message": "Email verified successfully. You can now log in.",
  "data": {
    "user": {
      "id": "675f1a2b3c4d5e6f7a8b9c0d",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "user",
      "status": "active",
      "isEmailVerified": true,
      "currency": "USD",
      "notificationPrefs": {
        "emailBudgetAlerts": true,
        "emailMonthlySummary": true,
        "realtimeAlerts": true
      }
    }
  }
}
```
**400 Bad Request:** `{ "success": false, "message": "Invalid or expired verification code/link" }`

---

## 3. Verify Email (Query Link)
`GET /api/auth/verify-email?token=<raw_token>`

### Sample Results
**200 OK** — Same JSON structure as `POST /api/auth/verify-email`.

---

## 4. Resend Verification Email
`POST /api/auth/resend-verification`

### Request Body
```json
{ "email": "john@example.com" }
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "message": "If an unverified account exists for that email, a new verification message has been sent."
}
```

---

## 5. Login
`POST /api/auth/login`

### Request Body
```json
{
  "email": "john@example.com",
  "password": "Password123"
}
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "675f1a2b3c4d5e6f7a8b9c0d",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "user",
      "status": "active",
      "isEmailVerified": true,
      "currency": "USD",
      "notificationPrefs": {
        "emailBudgetAlerts": true,
        "emailMonthlySummary": true,
        "realtimeAlerts": true
      },
      "lastLoginAt": "2026-12-21T09:30:00.000Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```
**401 Unauthorized:** `{ "success": false, "message": "Invalid email or password" }`  
**403 Forbidden:** `{ "success": false, "message": "Please verify your email address before logging in" }`

---

## 6. Refresh Access Token
`POST /api/auth/refresh`

### Request Body
```json
{ "refreshToken": "eyJhbGciOiJIUzI1NiIs..." }
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```
**401 Unauthorized:** `{ "success": false, "message": "Refresh token has been revoked. Please log in again." }`

---

## 7. Logout
`POST /api/auth/logout`

### Request Body
```json
{ "refreshToken": "eyJhbGciOiJIUzI1NiIs..." }
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

## 8. Forgot Password
`POST /api/auth/forgot-password`

### Request Body
```json
{ "email": "john@example.com" }
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "message": "If an account with that email exists, a password reset link has been sent."
}
```

---

## 9. Reset Password
`POST /api/auth/reset-password`

### Request Body
```json
{
  "token": "raw_reset_token_hex",
  "newPassword": "NewPassword123"
}
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "message": "Password reset successful. Please log in with your new password."
}
```
**400 Bad Request:** `{ "success": false, "message": "Invalid or expired password reset token" }`

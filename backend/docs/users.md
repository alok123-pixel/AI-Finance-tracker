# Users Profile API Documentation (`US-05`)

**Base Path:** `/api/users`  
**Swagger Tag:** `Users`  
**Authentication:** Required (`Authorization: Bearer <accessToken>`)

---

## 1. Get My Profile
`GET /api/users/me`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "user": {
      "_id": "675f1a2b3c4d5e6f7a8b9c0d",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "user",
      "status": "active",
      "isEmailVerified": true,
      "currency": "USD",
      "phone": "+15551234567",
      "notificationPrefs": {
        "emailBudgetAlerts": true,
        "emailMonthlySummary": true,
        "realtimeAlerts": true
      },
      "lastLoginAt": "2026-12-21T09:30:00.000Z"
    }
  }
}
```

---

## 2. Update Profile & Preferences
`PATCH /api/users/me`

### Request Body *(at least one field required)*
```json
{
  "name": "John Updated",
  "currency": "INR",
  "phone": "+919876543210",
  "notificationPrefs": {
    "emailBudgetAlerts": true,
    "emailMonthlySummary": false,
    "realtimeAlerts": true
  }
}
```

### Sample Result
**200 OK**
```json
{
  "success": true,
  "message": "Profile updated successfully",
  "data": {
    "user": {
      "_id": "675f1a2b3c4d5e6f7a8b9c0d",
      "name": "John Updated",
      "email": "john@example.com",
      "role": "user",
      "status": "active",
      "isEmailVerified": true,
      "currency": "INR",
      "phone": "+919876543210",
      "notificationPrefs": {
        "emailBudgetAlerts": true,
        "emailMonthlySummary": false,
        "realtimeAlerts": true
      },
      "lastLoginAt": "2026-12-21T09:30:00.000Z"
    }
  }
}
```

---

## 3. Change Password
`PATCH /api/users/me/password`

### Request Body
```json
{
  "currentPassword": "Password123",
  "newPassword": "NewPassword456"
}
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "message": "Password changed successfully. Please log in again."
}
```
**400 Bad Request:** `{ "success": false, "message": "Current password is incorrect" }`

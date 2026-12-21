# Admin Governance API Documentation (`US-06`, `US-31`, `US-35`)

**Base Path:** `/api/admin`  
**Swagger Tag:** `Admin`  
**Authentication:** Required (`Authorization: Bearer <accessToken>` with `role: "admin"`)  
**Privacy Rule:** Aggregate analytics and live monitors never expose individual users' private transactions, balances, or descriptions.

---

## 1. List Registered Users (`US-06`)
`GET /api/admin/users?role=user&status=active&search=john&page=1&limit=20`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "users": [
      {
        "_id": "675f1a2b3c4d5e6f7a8b9c0d",
        "name": "John Doe",
        "email": "john@example.com",
        "role": "user",
        "status": "active",
        "isEmailVerified": true,
        "currency": "USD",
        "lastLoginAt": "2026-12-21T09:30:00.000Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "totalItems": 1, "totalPages": 1 }
  }
}
```

---

## 2. Activate / Deactivate / Restrict User (`US-06`)
`PATCH /api/admin/users/:id/status`

### Request Body
```json
{
  "status": "restricted",
  "reason": "Suspicious activity review"
}
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "message": "User account status updated to restricted",
  "data": {
    "user": {
      "_id": "675f1a2b3c4d5e6f7a8b9c0d",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "user",
      "status": "restricted"
    }
  }
}
```
**400 Bad Request:** `{ "success": false, "message": "Admins cannot deactivate or restrict their own account" }`

---

## 3. Platform-Wide Categories CRUD
- `GET /api/admin/categories` → `{ "success": true, "data": { "categories": [...] } }`
- `POST /api/admin/categories` (`{ "name": "Subscriptions", "type": "expense", "icon": "repeat", "color": "#6366f1" }`) → `201 Created` `{ "success": true, "message": "Platform category created successfully", "data": { "category": {...} } }`
- `PATCH /api/admin/categories/:id` → `200 OK` `{ "success": true, "message": "Platform category updated successfully", "data": { "category": {...} } }`
- `DELETE /api/admin/categories/:id` → `200 OK` `{ "success": true, "message": "Platform category deleted successfully" }` *(or `409 Conflict` if referenced by user data)*

---

## 4. Aggregate Platform Analytics (`US-35`)
`GET /api/admin/analytics`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "users": {
      "totalUsers": 25,
      "verifiedUsers": 22,
      "newUsersLast7Days": 5,
      "byStatus": { "active": 23, "deactivated": 1, "restricted": 1 }
    },
    "activity": {
      "totalTransactionsCount": 412,
      "transactionsLast24h": 18,
      "activeBudgetsCount": 34,
      "activeRecurringRulesCount": 12
    },
    "aiUsageToday": { "requests": 14, "totalTokens": 5420 },
    "emails": { "pending": 0, "sent": 45, "failed": 2 },
    "liveSessions": { "activeUsersCount": 3, "activeSocketsCount": 4 }
  }
}
```

---

## 5. Live Platform Activity Monitor (`US-35`)
`GET /api/admin/live-activity`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "liveSessions": { "activeUsersCount": 3, "activeSocketsCount": 4 },
    "lastHourActionCounts": [
      { "action": "TRANSACTION_CREATED", "count": 6 },
      { "action": "USER_LOGIN", "count": 3 }
    ],
    "lastHourFailedEmails": 0,
    "timestamp": "2026-12-21T09:40:00.000Z"
  }
}
```

---

## 6. Audit Logs & Email Logs
- `GET /api/admin/audit-logs?action=&actorRole=&actorId=&page=1&limit=25`
  ```json
  {
    "success": true,
    "data": {
      "logs": [{ "_id": "...", "actorId": { "name": "...", "email": "...", "role": "user" }, "action": "USER_LOGIN", "createdAt": "..." }],
      "pagination": { "page": 1, "limit": 25, "totalItems": 1, "totalPages": 1 }
    }
  }
  ```
- `GET /api/admin/email-logs?status=failed&templateName=&to=&page=1&limit=25`
  ```json
  {
    "success": true,
    "data": {
      "logs": [{ "_id": "...", "to": "user@example.com", "templateName": "account_verification", "status": "failed", "errorMessage": "..." }],
      "pagination": { "page": 1, "limit": 25, "totalItems": 1, "totalPages": 1 }
    }
  }
  ```

---

## 7. System Configuration
- `GET /api/admin/config` → `{ "success": true, "data": { "config": { "key": "platform_settings", "allowRegistrations": true, "maintenanceMode": false, "aiEnabled": true, "defaultBudgetThresholds": [80, 100], "aiDailyRequestLimit": 60, "aiDailyTokenLimit": 100000 } } }`
- `PATCH /api/admin/config` (`{ "aiDailyRequestLimit": 75, "allowRegistrations": true }`) → `200 OK` `{ "success": true, "message": "System configuration updated successfully", "data": { "config": {...} } }`

---

## 8. Send Platform Announcement (`US-31`)
`POST /api/admin/announcements`

### Request Body
```json
{
  "title": "New AI Insights Released",
  "message": "Try the new AI anomaly detection and budget recommendations.",
  "sendEmail": true,
  "sendRealtime": true,
  "targetRole": "all"
}
```

### Sample Result
**200 OK**
```json
{
  "success": true,
  "message": "Platform announcement processed successfully",
  "data": {
    "title": "New AI Insights Released",
    "targetRole": "all",
    "realtimeBroadcasted": true,
    "emails": {
      "recipientCount": 22,
      "sentCount": 22,
      "failedCount": 0
    }
  }
}
```

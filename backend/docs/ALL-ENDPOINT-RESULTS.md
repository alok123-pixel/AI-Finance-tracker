# Consolidated API Endpoint Results Reference (All 63 Operations)

Single reference file storing the exact response/result payload for every endpoint in the backend.  
For full request bodies and parameters, see the individual feature files in `docs/`.

---

## Standard Error Response Format (400 / 401 / 403 / 404 / 409 / 429 / 500 / 502 / 503)
```json
{
  "success": false,
  "message": "Validation failed",
  "details": [{ "path": "amount", "message": "Amount must be greater than 0" }]
}
```

---

## 1. System
| Method | Endpoint | Status | Result Payload |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | `200` | `"Hello from server"` (plain text) |
| `GET` | `/health` | `200` | `{ "success": true, "status": "ok", "environment": "development", "database": "connected", "timestamp": "..." }` |

---

## 2. Auth (`/api/auth`)
| Method | Endpoint | Status | Result Payload |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | `201` | `{ "success": true, "message": "...", "data": { "user": { "id", "name", "email", "role", "status", "isEmailVerified", "currency", "notificationPrefs" } } }` |
| `POST` | `/api/auth/verify-email` | `200` | `{ "success": true, "message": "Email verified successfully. You can now log in.", "data": { "user": {...} } }` |
| `GET` | `/api/auth/verify-email` | `200` | `{ "success": true, "message": "Email verified successfully. You can now log in.", "data": { "user": {...} } }` |
| `POST` | `/api/auth/resend-verification` | `200` | `{ "success": true, "message": "If an unverified account exists for that email, a new verification message has been sent." }` |
| `POST` | `/api/auth/login` | `200` | `{ "success": true, "message": "Login successful", "data": { "user": {...}, "accessToken": "...", "refreshToken": "..." } }` |
| `POST` | `/api/auth/refresh` | `200` | `{ "success": true, "data": { "accessToken": "...", "refreshToken": "..." } }` |
| `POST` | `/api/auth/logout` | `200` | `{ "success": true, "message": "Logged out successfully" }` |
| `POST` | `/api/auth/forgot-password` | `200` | `{ "success": true, "message": "If an account with that email exists, a password reset link has been sent." }` |
| `POST` | `/api/auth/reset-password` | `200` | `{ "success": true, "message": "Password reset successful. Please log in with your new password." }` |

---

## 3. Users (`/api/users`)
| Method | Endpoint | Status | Result Payload |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users/me` | `200` | `{ "success": true, "data": { "user": { "_id", "name", "email", "role", "status", "isEmailVerified", "currency", "phone", "notificationPrefs", "lastLoginAt" } } }` |
| `PATCH` | `/api/users/me` | `200` | `{ "success": true, "message": "Profile updated successfully", "data": { "user": {...} } }` |
| `PATCH` | `/api/users/me/password` | `200` | `{ "success": true, "message": "Password changed successfully. Please log in again." }` |

---

## 4. Categories (`/api/categories`)
| Method | Endpoint | Status | Result Payload |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/categories` | `200` | `{ "success": true, "data": { "categories": [{ "_id", "name", "normalizedName", "type", "icon", "color", "isSystem", "userId", "isActive" }] } }` |
| `POST` | `/api/categories` | `201` | `{ "success": true, "message": "Category created successfully", "data": { "category": {...} } }` |
| `PATCH` | `/api/categories/:id` | `200` | `{ "success": true, "message": "Category updated successfully", "data": { "category": {...} } }` |
| `DELETE` | `/api/categories/:id` | `200` | `{ "success": true, "message": "Category deleted successfully" }` |

---

## 5. Transactions (`/api/transactions`)
| Method | Endpoint | Status | Result Payload |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/transactions` | `200` | `{ "success": true, "data": { "transactions": [...], "summary": { "totalIncome", "totalExpense", "netBalance", "filteredCount" }, "pagination": { "page", "limit", "totalItems", "totalPages" } } }` |
| `POST` | `/api/transactions` | `201` | `{ "success": true, "message": "Transaction created successfully", "data": { "transaction": {...}, "triggeredAlerts": [...] } }` |
| `GET` | `/api/transactions/:id` | `200` | `{ "success": true, "data": { "transaction": {...} } }` |
| `PATCH` | `/api/transactions/:id` | `200` | `{ "success": true, "message": "Transaction updated successfully", "data": { "transaction": {...}, "triggeredAlerts": [...] } }` |
| `DELETE` | `/api/transactions/:id` | `200` | `{ "success": true, "message": "Transaction deleted successfully" }` |
| `POST` | `/api/transactions/import/csv` | `201` / `200` | `{ "success": true, "message": "...", "data": { "totalRows", "importedCount", "skippedCount", "errors": [{ "row", "message" }], "triggeredAlerts": [...] } }` |
| `GET` | `/api/transactions/export/csv` | `200` | `text/csv` file attachment (`Date,Type,Category,Amount,PaymentMethod,Description,Notes,Source`) |
| `GET` | `/api/transactions/export/pdf` | `200` | `application/pdf` binary statement attachment with KPI summary & transaction table |

---

## 6. Recurring Transactions (`/api/recurring`)
| Method | Endpoint | Status | Result Payload |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/recurring` | `200` | `{ "success": true, "data": { "rules": [{ "_id", "type", "amount", "categoryId", "description", "frequency", "startDate", "endDate", "nextRunDate", "lastRunDate", "lastRunPeriodKey", "isActive" }] } }` |
| `POST` | `/api/recurring` | `201` | `{ "success": true, "message": "Recurring transaction rule created successfully", "data": { "rule": {...} } }` |
| `POST` | `/api/recurring/run-due` | `200` | `{ "success": true, "message": "Due recurring transactions processed", "data": { "processedRules", "createdTransactions", "deduplicatedSkips" } }` |
| `PATCH` | `/api/recurring/:id` | `200` | `{ "success": true, "message": "Recurring rule updated successfully", "data": { "rule": {...} } }` |
| `DELETE` | `/api/recurring/:id` | `200` | `{ "success": true, "message": "Recurring rule deleted successfully" }` |

---

## 7. Budgets (`/api/budgets`)
| Method | Endpoint | Status | Result Payload |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/budgets` | `200` | `{ "success": true, "data": { "budgets": [{ "_id", "categoryId", "month", "year", "limitAmount", "alertThresholds", "isActive", "spentAmount", "remainingAmount", "percentageUsed", "status", "triggeredThresholds" }] } }` |
| `GET` | `/api/budgets/alerts` | `200` | `{ "success": true, "data": { "alerts": [{ "_id", "budgetId", "categoryId", "month", "year", "threshold", "spentAmount", "limitAmount", "percentageUsed", "notifiedViaEmail", "notifiedViaSocket", "createdAt" }] } }` |
| `POST` | `/api/budgets` | `201` | `{ "success": true, "message": "Budget created successfully", "data": { "budget": {...}, "triggeredAlerts": [...] } }` |
| `PATCH` | `/api/budgets/:id` | `200` | `{ "success": true, "message": "Budget updated successfully", "data": { "budget": {...}, "triggeredAlerts": [...] } }` |
| `DELETE` | `/api/budgets/:id` | `200` | `{ "success": true, "message": "Budget deleted successfully" }` |

---

## 8. Analytics (`/api/analytics`)
| Method | Endpoint | Status | Result Payload |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/analytics/overview` | `200` | `{ "success": true, "data": { "period": { "month", "year", "label" }, "monthlySummary": {...}, "yearlySummary": {...}, "topExpenseCategories": [...], "budgets": [...] } }` |
| `GET` | `/api/analytics/distribution` | `200` | `{ "success": true, "data": { "startDate", "endDate", "type", "grandTotal", "items": [{ "categoryId", "name", "icon", "color", "total", "count", "percentage" }] } }` |
| `GET` | `/api/analytics/trends` | `200` | `{ "success": true, "data": { "trends": [{ "year", "month", "label", "totalIncome", "totalExpense", "netSavings", "transactionCount", "momIncomeChangePct", "momExpenseChangePct", "momNetSavingsChange" }] } }` |
| `POST` | `/api/analytics/send-monthly-summary` | `200` | `{ "success": true, "message": "...", "data": { "emailSent", "logId", "period", "summary" } }` |

---

## 9. AI Assistant (`/api/ai`)
| Method | Endpoint | Status | Result Payload |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/ai/usage` | `200` | `{ "success": true, "data": { "dailyRequestLimit", "dailyTokenLimit", "usedToday": { "requests", "totalTokens" } } }` |
| `POST` | `/api/ai/suggest-category` | `200` | `{ "success": true, "data": { "suggestion": { "categoryId", "categoryName", "confidence", "reason", "requiresUserConfirmation": true }, "model", "usage" } }` |
| `POST` | `/api/ai/monthly-summary` | `200` | `{ "success": true, "data": { "period", "verifiedMetrics", "narrative": { "headline", "summary", "highlights", "watchouts" }, "disclaimer", "model", "usage" } }` |
| `POST` | `/api/ai/budget-suggestions` | `200` | `{ "success": true, "data": { "targetPeriod", "rationale", "suggestions": [{ "categoryId", "categoryName", "suggestedLimit", "reason" }], "disclaimer", "model", "usage" } }` |
| `POST` | `/api/ai/anomalies` | `200` | `{ "success": true, "data": { "period", "detectedMetrics": { "transactionOutliers", "categorySpikes" }, "analysis": { "summary", "findings": [{ "title", "severity", "explanation" }] }, "disclaimer" } }` |
| `POST` | `/api/ai/insights` | `200` | `{ "success": true, "data": { "period", "verifiedMetrics", "insights": { "habitSummary", "patterns", "actionableTips" }, "disclaimer", "model", "usage" } }` |
| `POST` | `/api/ai/chat` | `200` | `{ "success": true, "data": { "conversationId", "reply", "disclaimer", "model", "usage" } }` |
| `GET` | `/api/ai/conversations` | `200` | `{ "success": true, "data": { "conversations": [{ "_id", "title", "lastMessageAt", "createdAt" }] } }` |
| `GET` | `/api/ai/conversations/:id` | `200` | `{ "success": true, "data": { "conversation": { "_id", "userId", "title", "messages": [{ "role", "content", "promptVersion", "createdAt" }], "lastMessageAt" } } }` |
| `DELETE` | `/api/ai/conversations/:id` | `200` | `{ "success": true, "message": "Conversation deleted successfully" }` |

---

## 10. Admin Governance (`/api/admin`)
| Method | Endpoint | Status | Result Payload |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/users` | `200` | `{ "success": true, "data": { "users": [...], "pagination": {...} } }` |
| `PATCH` | `/api/admin/users/:id/status` | `200` | `{ "success": true, "message": "User account status updated to ...", "data": { "user": {...} } }` |
| `GET` | `/api/admin/categories` | `200` | `{ "success": true, "data": { "categories": [...] } }` |
| `POST` | `/api/admin/categories` | `201` | `{ "success": true, "message": "Platform category created successfully", "data": { "category": {...} } }` |
| `PATCH` | `/api/admin/categories/:id` | `200` | `{ "success": true, "message": "Platform category updated successfully", "data": { "category": {...} } }` |
| `DELETE` | `/api/admin/categories/:id` | `200` | `{ "success": true, "message": "Platform category deleted successfully" }` |
| `GET` | `/api/admin/analytics` | `200` | `{ "success": true, "data": { "users", "activity", "aiUsageToday", "emails", "liveSessions" } }` |
| `GET` | `/api/admin/live-activity` | `200` | `{ "success": true, "data": { "liveSessions", "lastHourActionCounts", "lastHourFailedEmails", "timestamp" } }` |
| `GET` | `/api/admin/audit-logs` | `200` | `{ "success": true, "data": { "logs": [...], "pagination": {...} } }` |
| `GET` | `/api/admin/email-logs` | `200` | `{ "success": true, "data": { "logs": [...], "pagination": {...} } }` |
| `GET` | `/api/admin/config` | `200` | `{ "success": true, "data": { "config": {...} } }` |
| `PATCH` | `/api/admin/config` | `200` | `{ "success": true, "message": "System configuration updated successfully", "data": { "config": {...} } }` |
| `POST` | `/api/admin/announcements` | `200` | `{ "success": true, "message": "Platform announcement processed successfully", "data": { "title", "targetRole", "realtimeBroadcasted", "emails": { "recipientCount", "sentCount", "failedCount" } } }` |

# Backend API Documentation Index

- **Interactive Swagger UI:** `http://localhost:5000/api-docs` (powered by [swagger.ts](../config/swagger.ts) and [swagger.paths.ts](../config/swagger.paths.ts))
- **Consolidated Endpoint Results (All 62 Endpoints in One File):** [ALL-ENDPOINT-RESULTS.md](./ALL-ENDPOINT-RESULTS.md)

## Per-Feature Documentation Files
1. [auth.md](./auth.md) — Registration, OTP/Link Verification, Login, Refresh Rotation, Logout, Forgot/Reset Password (`US-01`–`US-04`, `US-27`, `US-28`)
2. [users.md](./users.md) — Profile, Preferences & Change Password (`US-05`)
3. [categories.md](./categories.md) — Default & Custom Categories CRUD (`US-11`)
4. [transactions.md](./transactions.md) — Income/Expense CRUD, Filtering, CSV Import & CSV/PDF Export (`US-07`–`US-10`, `US-13`, `US-14`)
5. [recurring.md](./recurring.md) — Idempotent Recurring Transaction Rules & Execution (`US-12`)
6. [budgets.md](./budgets.md) — Monthly Budgets, Spending Progress & Threshold Alerts (`US-15`–`US-17`, `US-29`, `US-32`)
7. [analytics.md](./analytics.md) — Monthly/Yearly Overview, Category Distribution, MoM Trends & Summary Email (`US-18`–`US-20`, `US-30`)
8. [ai-assistant.md](./ai-assistant.md) — AI Categorization, Summary, Budgets, Anomalies, Insights, Streaming Q&A & Usage (`US-21`–`US-26`, `US-34`)
9. [admin.md](./admin.md) — Admin User Governance, System Categories, Aggregate Analytics, Logs, Config & Announcements (`US-06`, `US-31`, `US-35`)
10. [websocket-events.md](./websocket-events.md) — Socket.IO Auth, Rooms & Real-Time Events (`US-32`–`US-35`)

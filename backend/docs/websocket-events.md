# Socket.IO Real-Time Events Reference (`US-32` – `US-35`)

**Connection URL:** `ws://localhost:5000` (via `socket.io-client`)  
**Handshake Auth:** `{ auth: { token: "<accessToken>" } }` or `Authorization: Bearer <accessToken>`

---

## Rooms Joined Automatically
- Every authenticated user joins: `user:<userId>`
- Admins additionally join: `admin:monitor`

---

## Server → Client Events

| Event Name | Room Scope | Payload Structure |
| :--- | :--- | :--- |
| `session:ready` | Connected socket | `{ "userId": "...", "role": "user", "rooms": ["user:..."], "timestamp": "..." }` |
| `dashboard:refresh` | `user:<userId>` | `{ "eventId": "uuid", "reason": "transaction_created", "timestamp": "..." }` |
| `budget:threshold_alert` | `user:<userId>` | `{ "eventId": "uuid", "alert": { "budgetId": "...", "budgetLabel": "Food & Dining", "threshold": 80, "spentAmount": 85, "limitAmount": 100, "percentageUsed": 85 }, "timestamp": "..." }` |
| `ai:stream:chunk` | `user:<userId>` | `{ "eventId": "uuid", "conversationId": "...", "chunk": "In December...", "timestamp": "..." }` |
| `ai:stream:done` | `user:<userId>` | `{ "eventId": "uuid", "conversationId": "...", "message": "<full reply>", "timestamp": "..." }` |
| `ai:stream:error` | `user:<userId>` | `{ "eventId": "uuid", "conversationId": "...", "message": "...", "timestamp": "..." }` |
| `admin:activity` | `admin:monitor` | `{ "eventId": "uuid", "activityType": "transaction_activity", "activeUsersCount": 3, "activeSocketsCount": 4, "timestamp": "..." }` |
| `platform:announcement` | All connected | `{ "eventId": "uuid", "title": "...", "message": "...", "timestamp": "..." }` |
| `socket:error` | Emitting socket | `{ "message": "Unauthorized room subscription", "room": "..." }` |

## Client → Server Events
- `room:subscribe` → `{ "room": "user:<yourOwnId>" }` *(strictly authorized; joining another user's room or `admin:monitor` as non-admin returns `socket:error`)*
- `room:unsubscribe` → `{ "room": "..." }`

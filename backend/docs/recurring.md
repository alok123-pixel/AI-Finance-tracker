# Recurring Transactions API Documentation (`US-12`)

**Base Path:** `/api/recurring`  
**Swagger Tag:** `Recurring`  
**Authentication:** Required (`Authorization: Bearer <accessToken>`)

---

## 1. List Recurring Rules
`GET /api/recurring?isActive=true&frequency=monthly&type=expense`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "rules": [
      {
        "_id": "675f3c4d5e6f7a8b9c0d1122",
        "type": "expense",
        "amount": 49.99,
        "categoryId": {
          "_id": "675f1a2b3c4d5e6f7a8b9c02",
          "name": "Utilities",
          "type": "expense",
          "icon": "zap",
          "color": "#ca8a04",
          "isSystem": true
        },
        "description": "Internet Bill",
        "frequency": "monthly",
        "startDate": "2026-12-01T00:00:00.000Z",
        "nextRunDate": "2027-01-01T00:00:00.000Z",
        "lastRunPeriodKey": "2026-12",
        "isActive": true
      }
    ]
  }
}
```

---

## 2. Create Recurring Rule
`POST /api/recurring`

### Request Body
```json
{
  "type": "expense",
  "amount": 49.99,
  "categoryId": "675f1a2b3c4d5e6f7a8b9c02",
  "description": "Internet Bill",
  "paymentMethod": "bank_transfer",
  "frequency": "monthly",
  "startDate": "2026-12-21",
  "isActive": true
}
```

### Sample Result
**201 Created**
```json
{
  "success": true,
  "message": "Recurring transaction rule created successfully",
  "data": {
    "rule": {
      "_id": "675f3c4d5e6f7a8b9c0d1122",
      "type": "expense",
      "amount": 49.99,
      "frequency": "monthly",
      "nextRunDate": "2026-12-21T00:00:00.000Z",
      "isActive": true
    }
  }
}
```

---

## 3. Run Due Recurring Rules (Idempotent)
`POST /api/recurring/run-due`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "message": "Due recurring transactions processed",
  "data": {
    "processedRules": 1,
    "createdTransactions": 1,
    "deduplicatedSkips": 0
  }
}
```

---

## 4. Update / Pause / Resume Rule
`PATCH /api/recurring/:id`

### Request Body
```json
{ "isActive": false, "amount": 55 }
```

### Sample Result
**200 OK**
```json
{
  "success": true,
  "message": "Recurring rule updated successfully",
  "data": {
    "rule": {
      "_id": "675f3c4d5e6f7a8b9c0d1122",
      "amount": 55,
      "isActive": false
    }
  }
}
```

---

## 5. Delete Recurring Rule
`DELETE /api/recurring/:id`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "message": "Recurring rule deleted successfully"
}
```

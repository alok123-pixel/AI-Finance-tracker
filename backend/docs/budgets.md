# Budgets & Threshold Alerts API Documentation (`US-15` – `US-17`, `US-29`, `US-32`)

**Base Path:** `/api/budgets`  
**Swagger Tag:** `Budgets`  
**Authentication:** Required (`Authorization: Bearer <accessToken>`)

---

## 1. List Budgets With Live Progress
`GET /api/budgets?month=12&year=2026&isActive=true`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "budgets": [
      {
        "_id": "675f4d5e6f7a8b9c0d113344",
        "userId": "675f1a2b3c4d5e6f7a8b9c0d",
        "categoryId": {
          "_id": "675f1a2b3c4d5e6f7a8b9c01",
          "name": "Food & Dining",
          "type": "expense",
          "icon": "utensils",
          "color": "#ea580c",
          "isSystem": true
        },
        "month": 12,
        "year": 2026,
        "limitAmount": 500,
        "alertThresholds": [80, 100],
        "isActive": true,
        "spentAmount": 425,
        "remainingAmount": 75,
        "percentageUsed": 85,
        "status": "warning",
        "triggeredThresholds": [80]
      }
    ]
  }
}
```

---

## 2. Create Monthly Budget
`POST /api/budgets`

### Request Body
```json
{
  "categoryId": "675f1a2b3c4d5e6f7a8b9c01",
  "month": 12,
  "year": 2026,
  "limitAmount": 500,
  "alertThresholds": [80, 100],
  "isActive": true
}
```
*(Pass `"categoryId": null` for an overall monthly budget across all expense categories.)*

### Sample Results
**201 Created**
```json
{
  "success": true,
  "message": "Budget created successfully",
  "data": {
    "budget": {
      "_id": "675f4d5e6f7a8b9c0d113344",
      "month": 12,
      "year": 2026,
      "limitAmount": 500,
      "alertThresholds": [80, 100],
      "spentAmount": 0,
      "remainingAmount": 500,
      "percentageUsed": 0,
      "status": "on_track",
      "triggeredThresholds": []
    },
    "triggeredAlerts": []
  }
}
```
**409 Conflict:** `{ "success": false, "message": "A budget for this category already exists for 12/2026" }`

---

## 3. Update Budget
`PATCH /api/budgets/:id`

### Request Body
```json
{
  "limitAmount": 600,
  "alertThresholds": [75, 90, 100]
}
```

### Sample Result
**200 OK**
```json
{
  "success": true,
  "message": "Budget updated successfully",
  "data": {
    "budget": {
      "_id": "675f4d5e6f7a8b9c0d113344",
      "limitAmount": 600,
      "alertThresholds": [75, 90, 100],
      "spentAmount": 425,
      "remainingAmount": 175,
      "percentageUsed": 70.8,
      "status": "on_track"
    },
    "triggeredAlerts": []
  }
}
```

---

## 4. Delete Budget
`DELETE /api/budgets/:id`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "message": "Budget deleted successfully"
}
```

---

## 5. List Triggered Budget Threshold Alerts History
`GET /api/budgets/alerts?month=12&year=2026&limit=20`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "alerts": [
      {
        "_id": "675f4d5e6f7a8b9c0d113399",
        "budgetId": "675f4d5e6f7a8b9c0d113344",
        "categoryId": {
          "_id": "675f1a2b3c4d5e6f7a8b9c01",
          "name": "Food & Dining",
          "icon": "utensils",
          "color": "#ea580c"
        },
        "month": 12,
        "year": 2026,
        "threshold": 80,
        "spentAmount": 425,
        "limitAmount": 500,
        "percentageUsed": 85,
        "notifiedViaEmail": true,
        "notifiedViaSocket": true,
        "createdAt": "2026-12-22T06:40:00.000Z"
      }
    ]
  }
}
```

# Financial Analytics API Documentation (`US-18` – `US-20`, `US-30`)

**Base Path:** `/api/analytics`  
**Swagger Tag:** `Analytics`  
**Authentication:** Required (`Authorization: Bearer <accessToken>`)

---

## 1. Monthly & Yearly Financial Overview (`US-18`)
`GET /api/analytics/overview?month=12&year=2026`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "period": {
      "month": 12,
      "year": 2026,
      "label": "December 2026"
    },
    "monthlySummary": {
      "totalIncome": 3200,
      "totalExpense": 950,
      "netSavings": 2250,
      "savingsRate": 70.3,
      "transactionCount": 14
    },
    "yearlySummary": {
      "totalIncome": 38400,
      "totalExpense": 14200,
      "netSavings": 24200,
      "savingsRate": 63,
      "transactionCount": 160
    },
    "topExpenseCategories": [
      {
        "categoryId": "675f1a2b3c4d5e6f7a8b9c01",
        "name": "Food & Dining",
        "icon": "utensils",
        "color": "#ea580c",
        "total": 425,
        "count": 8,
        "percentage": 44.7
      }
    ],
    "budgets": []
  }
}
```

---

## 2. Category Distribution for Charts (`US-19`)
`GET /api/analytics/distribution?type=expense&month=12&year=2026`  
*(Or use `?type=expense&startDate=2026-12-01&endDate=2026-12-31`)*

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "startDate": "2026-12-01T00:00:00.000Z",
    "endDate": "2026-12-31T23:59:59.999Z",
    "type": "expense",
    "grandTotal": 950,
    "items": [
      {
        "categoryId": "675f1a2b3c4d5e6f7a8b9c01",
        "name": "Food & Dining",
        "icon": "utensils",
        "color": "#ea580c",
        "total": 425,
        "count": 8,
        "percentage": 44.7
      }
    ]
  }
}
```

---

## 3. Monthly Trends & Month-over-Month Comparisons (`US-20`)
`GET /api/analytics/trends?months=6` *(or `?year=2026`)*

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "trends": [
      {
        "year": 2026,
        "month": 11,
        "label": "November 2026",
        "totalIncome": 3000,
        "totalExpense": 1100,
        "netSavings": 1900,
        "transactionCount": 12,
        "momIncomeChangePct": null,
        "momExpenseChangePct": null,
        "momNetSavingsChange": null
      },
      {
        "year": 2026,
        "month": 12,
        "label": "December 2026",
        "totalIncome": 3200,
        "totalExpense": 950,
        "netSavings": 2250,
        "transactionCount": 14,
        "momIncomeChangePct": 6.7,
        "momExpenseChangePct": -13.6,
        "momNetSavingsChange": 350
      }
    ]
  }
}
```

---

## 4. Send Monthly Financial Summary Email (`US-30`)
`POST /api/analytics/send-monthly-summary`

### Request Body *(optional)*
```json
{ "month": 12, "year": 2026 }
```

### Sample Result
**200 OK**
```json
{
  "success": true,
  "message": "Monthly summary email sent for December 2026",
  "data": {
    "emailSent": true,
    "logId": "675f5e6f7a8b9c0d11223344",
    "period": { "month": 12, "year": 2026, "label": "December 2026" },
    "summary": {
      "totalIncome": 3200,
      "totalExpense": 950,
      "netSavings": 2250,
      "savingsRate": 70.3,
      "transactionCount": 14
    }
  }
}
```

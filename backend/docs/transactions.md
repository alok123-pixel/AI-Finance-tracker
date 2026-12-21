# Transactions & Import/Export API Documentation (`US-07` – `US-10`, `US-13`, `US-14`)

**Base Path:** `/api/transactions`  
**Swagger Tag:** `Transactions`  
**Authentication:** Required (`Authorization: Bearer <accessToken>`)

---

## 1. Create Transaction
`POST /api/transactions`

### Request Body
```json
{
  "type": "expense",
  "amount": 24.5,
  "categoryId": "675f1a2b3c4d5e6f7a8b9c01",
  "description": "Lunch at cafe",
  "date": "2026-12-21",
  "paymentMethod": "card",
  "notes": "Team lunch"
}
```

### Sample Result
**201 Created**
```json
{
  "success": true,
  "message": "Transaction created successfully",
  "data": {
    "transaction": {
      "_id": "675f2b3c4d5e6f7a8b9c0d11",
      "userId": "675f1a2b3c4d5e6f7a8b9c0d",
      "type": "expense",
      "amount": 24.5,
      "categoryId": {
        "_id": "675f1a2b3c4d5e6f7a8b9c01",
        "name": "Food & Dining",
        "type": "expense",
        "icon": "utensils",
        "color": "#ea580c",
        "isSystem": true
      },
      "description": "Lunch at cafe",
      "date": "2026-12-21T00:00:00.000Z",
      "paymentMethod": "card",
      "notes": "Team lunch",
      "source": "manual"
    },
    "triggeredAlerts": []
  }
}
```

---

## 2. List & Filter Transactions
`GET /api/transactions?type=expense&startDate=2026-12-01&endDate=2026-12-31&minAmount=10&maxAmount=500&search=lunch&sortBy=date&sortOrder=desc&page=1&limit=20`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "transactions": [
      {
        "_id": "675f2b3c4d5e6f7a8b9c0d11",
        "type": "expense",
        "amount": 24.5,
        "categoryId": {
          "_id": "675f1a2b3c4d5e6f7a8b9c01",
          "name": "Food & Dining",
          "type": "expense",
          "icon": "utensils",
          "color": "#ea580c",
          "isSystem": true
        },
        "description": "Lunch at cafe",
        "date": "2026-12-21T00:00:00.000Z",
        "paymentMethod": "card",
        "source": "manual"
      }
    ],
    "summary": {
      "totalIncome": 3200,
      "totalExpense": 24.5,
      "netBalance": 3175.5,
      "filteredCount": 1
    },
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalItems": 1,
      "totalPages": 1
    }
  }
}
```

---

## 3. Get Single Transaction
`GET /api/transactions/:id`

### Sample Results
**200 OK**
```json
{
  "success": true,
  "data": {
    "transaction": {
      "_id": "675f2b3c4d5e6f7a8b9c0d11",
      "type": "expense",
      "amount": 24.5,
      "description": "Lunch at cafe"
    }
  }
}
```
**404 Not Found:** `{ "success": false, "message": "Transaction not found" }`

---

## 4. Update Transaction
`PATCH /api/transactions/:id`

### Request Body
```json
{ "amount": 30, "description": "Updated lunch" }
```

### Sample Result
**200 OK**
```json
{
  "success": true,
  "message": "Transaction updated successfully",
  "data": {
    "transaction": {
      "_id": "675f2b3c4d5e6f7a8b9c0d11",
      "amount": 30,
      "description": "Updated lunch"
    },
    "triggeredAlerts": []
  }
}
```

---

## 5. Delete Transaction
`DELETE /api/transactions/:id`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "message": "Transaction deleted successfully"
}
```

---

## 6. Import Transactions via CSV
`POST /api/transactions/import/csv` (`multipart/form-data`, key: `file`)

### Sample Result
**201 Created**
```json
{
  "success": true,
  "message": "Processed 4 CSV rows: 2 imported, 2 skipped.",
  "data": {
    "totalRows": 4,
    "importedCount": 2,
    "skippedCount": 2,
    "errors": [
      { "row": 4, "message": "amount: Number must be greater than 0" },
      { "row": 5, "message": "No active expense category found matching \"Unknown\"" }
    ],
    "triggeredAlerts": []
  }
}
```

---

## 7. Export Transactions as CSV
`GET /api/transactions/export/csv` *(supports same query filters as `GET /api/transactions`)*

### Sample Result
**200 OK** (`Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="transactions-YYYY-MM-DD.csv"`)
```csv
Date,Type,Category,Amount,PaymentMethod,Description,Notes,Source
2026-12-21,expense,Food & Dining,24.50,card,Lunch at cafe,Team lunch,manual
```

---

## 8. Export Transactions as PDF
`GET /api/transactions/export/pdf` *(supports same query filters as `GET /api/transactions`)*

### Sample Result
**200 OK** (`Content-Type: application/pdf`, `Content-Disposition: attachment; filename="transactions-YYYY-MM-DD.pdf"`) — binary PDF financial statement with summary totals and transaction table.

# AI Finance Assistant API Documentation (`US-21` – `US-26`, `US-34`)

**Base Path:** `/api/ai`  
**Swagger Tag:** `AI Assistant`  
**Authentication:** Required (`Authorization: Bearer <accessToken>`)  
**Rate Limiting:** `aiRateLimiter` (20 req / 5 min) + daily per-user request & token quota via `AIUsageLog`.

---

## 1. Check Daily AI Usage & Quotas
`GET /api/ai/usage`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "dailyRequestLimit": 60,
    "dailyTokenLimit": 100000,
    "usedToday": {
      "requests": 3,
      "totalTokens": 1840
    }
  }
}
```

---

## 2. Suggest Expense Category (`US-21`)
`POST /api/ai/suggest-category`

### Request Body
```json
{
  "description": "Starbucks iced latte",
  "amount": 6.5
}
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "data": {
    "suggestion": {
      "categoryId": "675f1a2b3c4d5e6f7a8b9c01",
      "categoryName": "Food & Dining",
      "confidence": 0.94,
      "reason": "Coffee shop beverage purchase matches Food & Dining.",
      "requiresUserConfirmation": true
    },
    "model": "gpt-4o-mini",
    "usage": { "promptTokens": 190, "completionTokens": 45, "totalTokens": 235 }
  }
}
```
**503 Service Unavailable:** `{ "success": false, "message": "AI service is not configured. Please set OPENAI_API_KEY on the server." }`

---

## 3. Generate AI Monthly Summary (`US-22`)
`POST /api/ai/monthly-summary`

### Request Body *(optional)*
```json
{ "month": 12, "year": 2026 }
```

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "period": { "month": 12, "year": 2026, "label": "December 2026" },
    "verifiedMetrics": {
      "totalIncome": 3200,
      "totalExpense": 950,
      "netSavings": 2250,
      "savingsRate": 70.3,
      "transactionCount": 14
    },
    "narrative": {
      "headline": "Strong December savings rate of 70.3%",
      "summary": "You earned 3,200.00 and spent 950.00 in December 2026, retaining 2,250.00 in net savings.",
      "highlights": ["Food & Dining accounted for 44.7% of total monthly expenses."],
      "watchouts": ["Dining spending is approaching your monthly threshold."]
    },
    "disclaimer": "AI-generated insights are for informational purposes only and do not constitute guaranteed financial advice.",
    "model": "gpt-4o-mini",
    "usage": { "promptTokens": 310, "completionTokens": 120, "totalTokens": 430 }
  }
}
```

---

## 4. Suggest Monthly Budgets From History (`US-24`)
`POST /api/ai/budget-suggestions`

### Request Body *(optional)*
```json
{ "month": 12, "year": 2026, "lookbackMonths": 3 }
```

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "targetPeriod": "December 2026",
    "rationale": "Suggestions are based on your trailing 3-month category averages.",
    "suggestions": [
      {
        "categoryId": "675f1a2b3c4d5e6f7a8b9c01",
        "categoryName": "Food & Dining",
        "suggestedLimit": 400,
        "reason": "Your 3-month average spend is 380.00."
      }
    ],
    "disclaimer": "AI-generated insights are for informational purposes only and do not constitute guaranteed financial advice.",
    "model": "gpt-4o-mini",
    "usage": { "promptTokens": 280, "completionTokens": 95, "totalTokens": 375 }
  }
}
```

---

## 5. Detect & Explain Unusual Spending Patterns (`US-25`)
`POST /api/ai/anomalies`

### Request Body *(optional)*
```json
{ "month": 12, "year": 2026 }
```

### Sample Result (When Outliers Detected)
**200 OK**
```json
{
  "success": true,
  "data": {
    "period": "December 2026",
    "detectedMetrics": {
      "currency": "USD",
      "period": "December 2026",
      "totalExpensesEvaluated": 8,
      "transactionOutliers": [
        {
          "transactionId": "675f2b3c4d5e6f7a8b9c0d19",
          "date": "2026-12-15",
          "categoryName": "Food & Dining",
          "amount": 250,
          "categoryAverage": 25,
          "multiplier": 10,
          "description": "Big Banquet"
        }
      ],
      "categorySpikes": []
    },
    "analysis": {
      "summary": "One unusually large Food & Dining expense was detected this month.",
      "findings": [
        {
          "title": "10x Food & Dining outlier ($250.00)",
          "severity": "high",
          "explanation": "\"Big Banquet\" on 2026-12-15 is 10x your historical Food & Dining transaction average of $25.00."
        }
      ]
    },
    "disclaimer": "AI-generated insights are for informational purposes only and do not constitute guaranteed financial advice."
  }
}
```

---

## 6. Explain Spending Habits & Tips (`US-26`)
`POST /api/ai/insights`

### Request Body *(optional)*
```json
{ "month": 12, "year": 2026 }
```

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "period": { "month": 12, "year": 2026, "label": "December 2026" },
    "verifiedMetrics": { "totalIncome": 3200, "totalExpense": 950, "netSavings": 2250, "savingsRate": 70.3, "transactionCount": 14 },
    "insights": {
      "habitSummary": "Your spending remains well below monthly income with consistent savings.",
      "patterns": ["Food & Dining makes up your largest discretionary category."],
      "actionableTips": ["Set an 80% budget alert on discretionary categories to catch spikes early."]
    },
    "disclaimer": "AI-generated insights are for informational purposes only and do not constitute guaranteed financial advice."
  }
}
```

---

## 7. Natural-Language Q&A Chat With Socket.IO Streaming (`US-23`, `US-34`)
`POST /api/ai/chat`

### Request Body
```json
{
  "message": "How much did I spend on food this month?",
  "conversationId": "675f6a7b8c9d0e1f2a3b4c5d",
  "streamToSocket": true
}
```

### Sample Result
**200 OK** *(while streaming chunks live via Socket.IO `ai:stream:chunk` and `ai:stream:done`)*
```json
{
  "success": true,
  "data": {
    "conversationId": "675f6a7b8c9d0e1f2a3b4c5d",
    "reply": "In December 2026, your Food & Dining expenses total USD 425.00 across 8 transactions (44.7% of your total expenses).",
    "disclaimer": "AI-generated insights are for informational purposes only and do not constitute guaranteed financial advice.",
    "model": "gpt-4o-mini",
    "usage": { "promptTokens": 420, "completionTokens": 38, "totalTokens": 458 }
  }
}
```

---

## 8. Manage AI Conversations (`US-23`)
- `GET /api/ai/conversations` → `{ "success": true, "data": { "conversations": [{ "_id": "...", "title": "...", "lastMessageAt": "..." }] } }`
- `GET /api/ai/conversations/:id` → `{ "success": true, "data": { "conversation": { "_id": "...", "title": "...", "messages": [...] } } }`
- `DELETE /api/ai/conversations/:id` → `{ "success": true, "message": "Conversation deleted successfully" }`

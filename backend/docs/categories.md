# Categories API Documentation (`US-11`)

**Base Path:** `/api/categories`  
**Swagger Tag:** `Categories`  
**Authentication:** Required (`Authorization: Bearer <accessToken>`)

---

## 1. List Accessible Categories (System + Personal)
`GET /api/categories?type=expense&includeInactive=false`

### Sample Result
**200 OK**
```json
{
  "success": true,
  "data": {
    "categories": [
      {
        "_id": "675f1a2b3c4d5e6f7a8b9c01",
        "name": "Food & Dining",
        "normalizedName": "food & dining",
        "type": "expense",
        "icon": "utensils",
        "color": "#ea580c",
        "isSystem": true,
        "userId": null,
        "isActive": true
      }
    ]
  }
}
```

---

## 2. Create Custom Category
`POST /api/categories`

### Request Body
```json
{
  "name": "Coffee Shops",
  "type": "expense",
  "icon": "coffee",
  "color": "#10b981"
}
```

### Sample Results
**201 Created**
```json
{
  "success": true,
  "message": "Category created successfully",
  "data": {
    "category": {
      "_id": "675f1a2b3c4d5e6f7a8b9c99",
      "name": "Coffee Shops",
      "normalizedName": "coffee shops",
      "type": "expense",
      "icon": "coffee",
      "color": "#10b981",
      "isSystem": false,
      "userId": "675f1a2b3c4d5e6f7a8b9c0d",
      "isActive": true
    }
  }
}
```
**409 Conflict:** `{ "success": false, "message": "A expense category named \"Coffee Shops\" already exists" }`

---

## 3. Update Custom Category
`PATCH /api/categories/:id`

### Request Body
```json
{
  "name": "Cafes",
  "color": "#059669",
  "isActive": true
}
```

### Sample Results
**200 OK**
```json
{
  "success": true,
  "message": "Category updated successfully",
  "data": {
    "category": {
      "_id": "675f1a2b3c4d5e6f7a8b9c99",
      "name": "Cafes",
      "type": "expense",
      "color": "#059669",
      "isSystem": false,
      "isActive": true
    }
  }
}
```
**403 Forbidden:** `{ "success": false, "message": "Platform default categories cannot be modified" }`

---

## 4. Delete Unused Custom Category
`DELETE /api/categories/:id`

### Sample Results
**200 OK**
```json
{
  "success": true,
  "message": "Category deleted successfully"
}
```
**409 Conflict:** `{ "success": false, "message": "Cannot delete category because existing transactions use it. Reassign those transactions first or deactivate the category." }`

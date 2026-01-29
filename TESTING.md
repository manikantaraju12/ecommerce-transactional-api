# Testing Guide

This document provides comprehensive testing scenarios for the E-Commerce Transactional API.

## Prerequisites

- Services running: `docker-compose up --build`
- API accessible at `http://localhost:8080`
- `curl` or Postman installed

## Test Cases

### 1. Health Check Endpoint

**Objective**: Verify service and database connectivity

**Request**:
```bash
curl http://localhost:8080/health
```

**Expected Response** (200 OK):
```json
{
  "status": "ok",
  "db": "healthy"
}
```

**Success Criteria**:
- Status code is 200
- Response contains `status: "ok"` and `db: "healthy"`

---

### 2. List Products

**Objective**: Verify product catalog is accessible

**Request**:
```bash
curl http://localhost:8080/api/products
```

**Expected Response** (200 OK):
```json
[
  {
    "id": 1,
    "name": "Laptop",
    "price": 999.99,
    "stock": 5
  },
  {
    "id": 2,
    "name": "Wireless Mouse",
    "price": 29.99,
    "stock": 15
  },
  {
    "id": 3,
    "name": "USB-C Cable",
    "price": 9.99,
    "stock": 0
  },
  {
    "id": 4,
    "name": "Mechanical Keyboard",
    "price": 149.99,
    "stock": 8
  },
  {
    "id": 5,
    "name": "Monitor",
    "price": 299.99,
    "stock": 3
  }
]
```

**Success Criteria**:
- Status code is 200
- Array contains at least 5 products
- Each product has id, name, price, stock
- Prices are numbers, stock is integers
- Product 3 has stock = 0 (for out-of-stock testing)

---

### 3. Create Order - Success Case

**Objective**: Create a successful order with valid inventory

**Request**:
```bash
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": 1,
    "items": [
      {"productId": 1, "quantity": 1}
    ]
  }'
```

**Expected Response** (201 Created):
```json
{
  "orderId": 1,
  "status": "processing",
  "totalAmount": 999.99
}
```

**Success Criteria**:
- Status code is 201
- Response contains orderId, status, and totalAmount
- status is "processing"
- totalAmount = price × quantity (999.99 × 1 = 999.99)

**Verification Steps**:
1. Verify order exists in database:
```bash
# Connect to database
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT * FROM orders WHERE id = 1;"
```

2. Verify stock was decremented:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT id, stock FROM products WHERE id = 1;"
# Should show stock = 4 (was 5, decremented by 1)
```

3. Verify order items:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT * FROM order_items WHERE order_id = 1;"
```

4. Verify payment record:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT * FROM payments WHERE order_id = 1;"
# Should show status = 'succeeded'
```

---

### 4. Create Order - Multiple Items

**Objective**: Create order with multiple items

**Request**:
```bash
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": 1,
    "items": [
      {"productId": 2, "quantity": 2},
      {"productId": 4, "quantity": 1}
    ]
  }'
```

**Expected Response** (201 Created):
```json
{
  "orderId": 2,
  "status": "processing",
  "totalAmount": 209.97
}
```

**Calculation**: (29.99 × 2) + (149.99 × 1) = 59.98 + 149.99 = 209.97

**Success Criteria**:
- totalAmount correctly calculated as sum of all items
- Stock decremented for both products
- All items appear in order_items table

---

### 5. Create Order - Insufficient Stock (ROLLBACK TEST)

**Objective**: Verify transaction rollback when inventory is insufficient

**Pre-requisites**:
- Product 3 (USB-C Cable) has stock = 0
- No prior modifications have been made

**Request**:
```bash
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": 1,
    "items": [
      {"productId": 3, "quantity": 1}
    ]
  }'
```

**Expected Response** (400 Bad Request):
```json
{
  "error": "Insufficient stock for product 3. Requested: 1, Available: 0"
}
```

**Success Criteria**:
- Status code is 400
- Error message indicates insufficient stock

**Verification Steps** (Critical for ACID compliance):

1. Verify NO order was created:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT COUNT(*) FROM orders WHERE user_id = 1 AND status = 'pending';"
# Should return 0 (no pending orders)
```

2. Verify NO order items were created:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT COUNT(*) FROM order_items WHERE product_id = 3;"
# Should return 0
```

3. Verify NO payment was recorded:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT COUNT(*) FROM payments WHERE amount IS NOT NULL;"
# Count should be unchanged from previous orders
```

4. Verify stock was NOT modified:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT id, stock FROM products WHERE id = 3;"
# Should show stock = 0 (unchanged)
```

---

### 6. Create Order - Partial Insufficient Stock (ROLLBACK TEST)

**Objective**: Verify entire transaction rolls back even when only one item has insufficient stock

**Request**:
```bash
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": 2,
    "items": [
      {"productId": 1, "quantity": 10},
      {"productId": 2, "quantity": 1}
    ]
  }'
```

**Expected Response** (400 Bad Request):
```json
{
  "error": "Insufficient stock for product 1. Requested: 10, Available: ..."
}
```

**Success Criteria**:
- Transaction fails
- Stock for BOTH products remains unchanged
- No order created
- Demonstrates atomic all-or-nothing semantics

---

### 7. Get Order Details

**Objective**: Retrieve complete order information with user and items

**Prerequisites**: Must have created an order (Test Case 3)

**Request**:
```bash
curl http://localhost:8080/api/orders/1
```

**Expected Response** (200 OK):
```json
{
  "orderId": 1,
  "status": "processing",
  "totalAmount": 999.99,
  "createdAt": "2024-01-27T15:30:45.123Z",
  "user": {
    "id": 1,
    "email": "john.doe@example.com"
  },
  "items": [
    {
      "productId": 1,
      "productName": "Laptop",
      "quantity": 1,
      "price": 999.99
    }
  ]
}
```

**Success Criteria**:
- Status code is 200
- Contains order and user information
- Items array populated with correct details
- createdAt is ISO 8601 timestamp
- Price matches product price at time of order

**Verification Steps**:
1. Verify joins work correctly (users, orders, order_items, products)
2. Confirm data accuracy across related tables

---

### 8. Get Order Details - Not Found

**Objective**: Verify proper error handling for non-existent orders

**Request**:
```bash
curl http://localhost:8080/api/orders/99999
```

**Expected Response** (404 Not Found):
```json
{
  "error": "Order not found"
}
```

**Success Criteria**:
- Status code is 404
- Clear error message

---

### 9. Cancel Order - Success Case

**Objective**: Cancel an order and restore inventory

**Prerequisites**: Must have created an order (Test Case 3)

**Before Cancellation**:
```bash
# Note the stock of Product 1
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT id, stock FROM products WHERE id = 1;"
# Should be 4 (5 - 1 from order creation)
```

**Request**:
```bash
curl -X PUT http://localhost:8080/api/orders/1/cancel
```

**Expected Response** (200 OK):
```json
{
  "orderId": 1,
  "status": "cancelled"
}
```

**Success Criteria**:
- Status code is 200
- Order status changed to "cancelled"

**Verification Steps**:

1. Verify order status updated:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT id, status FROM orders WHERE id = 1;"
# Should show status = 'cancelled'
```

2. Verify stock was restored:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT id, stock FROM products WHERE id = 1;"
# Should be 5 (restored from 4)
```

3. Verify payment still exists (not deleted):
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT * FROM payments WHERE order_id = 1;"
# Payment record should still exist (for audit trail)
```

---

### 10. Cancel Order - Idempotent Operation

**Objective**: Verify canceling an already-canceled order is safe and idempotent

**Prerequisites**: Must have canceled an order (Test Case 9)

**Before Second Cancellation**:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT id, stock FROM products WHERE id = 1;"
# Stock should be 5 (fully restored)
```

**Request** (Cancel already-canceled order):
```bash
curl -X PUT http://localhost:8080/api/orders/1/cancel
```

**Expected Response** (200 OK):
```json
{
  "orderId": 1,
  "status": "cancelled"
}
```

**Success Criteria**:
- Status code is 200 (successful)
- Response same as first cancellation
- **CRITICAL**: Stock is NOT restored again

**Verification Steps**:

1. Verify stock unchanged:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT id, stock FROM products WHERE id = 1;"
# Should STILL be 5 (NOT restored to 6)
# This proves idempotency
```

2. Verify no duplicate transactions:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT COUNT(*) FROM payments WHERE order_id = 1;"
# Should be exactly 1 (no duplicates)
```

---

### 11. Cancel Order - Multiple Items Restoration

**Objective**: Verify all item stocks are restored when canceling multi-item order

**Prerequisites**: Must have created multi-item order (Test Case 4)

**Before Cancellation - Capture Stock**:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT id, stock FROM products WHERE id IN (2, 4);"
# Product 2: should be 13 (15 - 2)
# Product 4: should be 7 (8 - 1)
```

**Request**:
```bash
curl -X PUT http://localhost:8080/api/orders/2/cancel
```

**Verification Steps**:

1. Verify both items restored:
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT id, stock FROM products WHERE id IN (2, 4);"
# Product 2: should be 15 (13 + 2)
# Product 4: should be 8 (7 + 1)
```

---

### 12. Invalid Request - Missing Fields

**Objective**: Verify input validation

**Request** (Missing items):
```bash
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": 1
  }'
```

**Expected Response** (400 Bad Request):
```json
{
  "error": "Invalid request. Required: userId and items array with productId and quantity"
}
```

---

### 13. Invalid Request - Invalid Item

**Objective**: Verify item-level validation

**Request** (Missing quantity):
```bash
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": 1,
    "items": [
      {"productId": 1}
    ]
  }'
```

**Expected Response** (400 Bad Request):
```json
{
  "error": "Invalid item. Each item must have productId and quantity > 0"
}
```

---

## Performance Testing

### Concurrent Order Creation

**Objective**: Verify system handles concurrent orders correctly

```bash
# Terminal 1
for i in {1..5}; do
  curl -X POST http://localhost:8080/api/orders \
    -H "Content-Type: application/json" \
    -d "{\"userId\": 1, \"items\": [{\"productId\": 2, \"quantity\": 1}]}" &
done
wait
```

**Success Criteria**:
- All requests succeed or fail gracefully
- Final stock level is correct
- No corrupted data in database
- No race conditions

---

## Database Verification Checklist

After running tests, verify database integrity:

```bash
# 1. Verify referential integrity
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "
SELECT COUNT(*) FROM orders WHERE user_id NOT IN (SELECT id FROM users);
"
# Should return 0

# 2. Verify order totals match items
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "
SELECT o.id, o.total_amount, SUM(oi.price * oi.quantity) as calculated_total
FROM orders o
LEFT JOIN order_items oi ON o.id = oi.order_id
GROUP BY o.id
HAVING o.total_amount != SUM(oi.price * oi.quantity);
"
# Should return no rows (all totals match)

# 3. Verify stock never negative
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "
SELECT COUNT(*) FROM products WHERE stock < 0;
"
# Should return 0

# 4. Verify payments match orders
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "
SELECT COUNT(*) FROM payments WHERE order_id NOT IN (SELECT id FROM orders);
"
# Should return 0
```

## Summary

All tests should pass to verify:
- ✅ ACID Compliance (Atomicity, Consistency, Isolation, Durability)
- ✅ Transactional Rollback on Failure
- ✅ Inventory Management
- ✅ Payment Processing
- ✅ Idempotent Operations
- ✅ Error Handling
- ✅ Data Integrity
- ✅ Concurrent Access Safety

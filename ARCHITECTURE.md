# Architecture Documentation

## System Overview

The E-Commerce Transactional API is built on a layered architecture designed for reliability, maintainability, and ACID compliance.

```
┌─────────────────────────────────────────┐
│           HTTP Clients                  │
│        (curl, Postman, etc)             │
└────────────────┬────────────────────────┘
                 │
┌─────────────────▼────────────────────────┐
│      Express.js HTTP Server              │
│    (Routes, Middleware, Error Handling)  │
└────────────┬──────────────────┬──────────┘
             │                  │
┌────────────▼──────┐  ┌────────▼─────────┐
│  Route Handlers   │  │  Service Layer   │
│  - Health         │  │  - OrderService  │
│  - Products       │  │  - Business Logic│
│  - Orders         │  │  - Transactions  │
└────────────┬──────┘  └────────┬─────────┘
             │                  │
└────────────┬──────────────────┘
             │
┌────────────▼──────────────────────────────┐
│      Database Connection Pool             │
│      (pg Node.js Driver)                  │
└────────────┬──────────────────────────────┘
             │
┌────────────▼──────────────────────────────┐
│      PostgreSQL 13+ Database              │
│   (ACID Transactions, Constraints)        │
└───────────────────────────────────────────┘
```

## Layered Architecture

### 1. Presentation Layer (Routes)

**Files**: `src/routes/*.js`

Responsible for:
- HTTP request/response handling
- Input validation
- HTTP status code selection
- Response formatting

**Files**:
- `health.js`: Health check endpoint
- `products.js`: Product listing
- `orders.js`: Order operations (create, retrieve, cancel)

**Key Principle**: Routes should be thin, delegating business logic to services.

```javascript
// Example: Route delegates to service
router.post('/', async (req, res) => {
  // 1. Validate input
  if (!userId || !items) {
    return res.status(400).json({ error: 'Invalid request' });
  }
  
  // 2. Call service (business logic)
  const order = await orderService.createOrder(userId, items);
  
  // 3. Format and return response
  res.status(201).json(order);
});
```

### 2. Service Layer (Business Logic)

**File**: `src/services/orderService.js`

Responsible for:
- Complex business operations
- Transaction management
- Error handling and recovery
- Inventory management
- Payment processing

**Key Methods**:

#### `createOrder(userId, items)`
- Encapsulates entire order creation transaction
- Handles inventory validation and reservation
- Manages payment processing
- Implements rollback on failure

```javascript
async createOrder(userId, items) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    
    // 1. Validate user
    // 2. Check inventory (with FOR UPDATE locking)
    // 3. Reserve stock (UPDATE with version check for optimistic locking)
    // 4. Create order
    // 5. Create order items
    // 6. Process payment
    
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
```

#### `cancelOrder(orderId)`
- Cancels order and restores inventory atomically
- Implements idempotency (safe to call multiple times)
- Checks order state before allowing cancellation

```javascript
async cancelOrder(orderId) {
  // If already cancelled, return success immediately (idempotent)
  if (currentStatus === 'cancelled') {
    await client.query('COMMIT');
    return { orderId, status: 'cancelled' };
  }
  
  // Otherwise, proceed with cancellation and stock restoration
}
```

### 3. Data Access Layer (Database)

**File**: `src/db.js`

Responsible for:
- Database connection pooling
- Connection lifecycle management

```javascript
const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
});

// All queries use the pool for connection reuse
```

### 4. Database Layer

**Location**: `db/seeds/`

- `01-schema.sql`: Table definitions and constraints
- `02-seed-data.sql`: Initial data population

## Transaction Flow

### Order Creation Transaction

```
START TRANSACTION
  │
  ├─→ Validate user exists
  │   └─→ SELECT FROM users WHERE id = ? (user must exist)
  │
  ├─→ For each order item:
  │   │
  │   ├─→ SELECT FROM products FOR UPDATE (lock row)
  │   │   (prevents other transactions from modifying this product)
  │   │
  │   ├─→ Check stock >= requested quantity
  │   │   └─→ FAIL? ROLLBACK entire transaction
  │   │
  │   └─→ UPDATE products SET stock = stock - quantity
  │       WHERE version = ? (optimistic locking)
  │       └─→ Version mismatch? ROLLBACK (concurrent modification)
  │
  ├─→ INSERT INTO orders (...)
  │
  ├─→ For each item, INSERT INTO order_items (...)
  │
  ├─→ INSERT INTO payments (...) with status = 'succeeded'
  │
  └─→ COMMIT
      └─→ All changes persisted atomically
          OR
      └─→ ROLLBACK
          └─→ ALL changes discarded (no partial state)
```

### Order Cancellation Transaction

```
START TRANSACTION
  │
  ├─→ SELECT FROM orders FOR UPDATE (lock order)
  │
  ├─→ Check current status
  │   ├─→ Already cancelled? 
  │   │   └─→ COMMIT (idempotent - no further changes)
  │   │
  │   └─→ Shipped/Delivered?
  │       └─→ ROLLBACK (cannot cancel)
  │
  ├─→ For each order item:
  │   │
  │   ├─→ SELECT FROM products FOR UPDATE (lock product)
  │   │
  │   └─→ UPDATE products SET stock = stock + quantity
  │
  ├─→ UPDATE orders SET status = 'cancelled'
  │
  └─→ COMMIT
```

## Concurrency Control

### Optimistic Locking

**Purpose**: Allow high-concurrency order creation without row-level locks that persist across the entire transaction.

**Implementation**:
1. Add `version` column to `products` table
2. When updating stock:
   ```sql
   UPDATE products 
   SET stock = new_stock, version = version + 1 
   WHERE id = ? AND version = ?
   ```
3. If `version` doesn't match, another transaction modified the product

**Advantage**: Better performance for read-heavy scenarios

**Disadvantage**: May require retry logic for high-contention scenarios

### Pessimistic Locking

**Purpose**: Prevent other transactions from even reading the row while locked.

**Implementation**: `SELECT ... FOR UPDATE` in the transaction

```javascript
// This row is locked - other transactions wait or get blocked
const result = await client.query(
  'SELECT id, stock, version FROM products WHERE id = $1 FOR UPDATE',
  [productId]
);
```

**When Used**: Before making modifications to ensure consistency

## Isolation Levels

### READ COMMITTED (Used in this project)

**Properties**:
- Only sees committed data (prevents dirty reads)
- May see non-repeatable reads and phantom reads

**Behavior**:
```
Transaction A: SELECT stock = 10
Transaction B: UPDATE stock = 5 (and commits)
Transaction A: SELECT stock = 5 (now sees updated value)
```

**Trade-off**: Good balance between consistency and performance

### REPEATABLE READ

**Properties**:
- Transaction sees consistent snapshot of data
- Prevents dirty reads and non-repeatable reads
- May see phantom reads

**Use Case**: When you need to read data multiple times in one transaction

### SERIALIZABLE

**Properties**:
- Complete isolation - appears as if transactions ran sequentially
- Prevents all anomalies but highest overhead

**Use Case**: Complex reporting with strict consistency requirements

## Error Handling Strategy

### Transaction Failures

All service methods wrap operations in try-catch-finally:

```javascript
try {
  await client.query('BEGIN');
  // ... operations ...
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  // Translate error to appropriate exception
  throw new OrderCreationError(error.message);
} finally {
  client.release(); // Always return connection to pool
}
```

### API Error Responses

Routes translate service errors to HTTP status codes:

```javascript
if (error.message.includes('Insufficient stock')) {
  return res.status(400).json({ error: error.message });
}
if (error.message.includes('not found')) {
  return res.status(404).json({ error: error.message });
}
if (error.message.includes('Optimistic lock')) {
  return res.status(409).json({ error: 'Retry request' });
}
```

## Logging Architecture

**File**: `src/utils/logger.js`

Provides structured JSON logging for:
- Transaction lifecycle events
- Inventory operations
- Payment processing
- Error conditions

**Log Events**:
- `TRANSACTION_START`: Transaction begins
- `INVENTORY_CHECK_SUCCESS`: Stock verified
- `STOCK_RESERVED`: Inventory decremented
- `ORDER_CREATED`: Order inserted
- `PAYMENT_SUCCEEDED`: Payment processed
- `TRANSACTION_COMMIT`: Changes persisted
- `TRANSACTION_ROLLBACK`: Changes reverted

**Benefits**:
- Easy to parse for monitoring
- Includes transactionId for tracing
- Helps debug concurrent issues
- Suitable for centralized logging (ELK, Splunk)

## Performance Optimization

### Connection Pooling

```javascript
const pool = new Pool({
  max: 20,                    // Max connections
  idleTimeoutMillis: 30000,  // Close idle connections
  connectionTimeoutMillis: 2000,
});
```

**Benefit**: Reuses connections instead of creating new ones per request

### Database Indexes

```sql
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_product_id ON order_items(product_id);
CREATE INDEX idx_payments_order_id ON payments(order_id);
```

**Benefit**: Speeds up WHERE clauses and JOINs

### Row Locking Minimization

Uses `FOR UPDATE` only when modifying, not throughout transaction

```javascript
// Good: Lock only when needed
const productResult = await client.query(
  'SELECT ... FROM products WHERE id = $1 FOR UPDATE',
  [productId]
);

// Not in final transaction - lock is released immediately after UPDATE
```

## Deployment Architecture

```
Docker Container (Node.js + Express)
    ↓
Connection Pool (max 20 connections)
    ↓
PostgreSQL Container (Primary Database)
    ↓
Data on Docker Volume (Persistent Storage)
```

### Docker Compose Orchestration

- `app` service: Express application
- `db` service: PostgreSQL database
- Network: Isolated bridge network
- Health checks: Automatic service readiness verification

## Scalability Considerations

### Horizontal Scaling

To scale to multiple app instances:

1. **Add reverse proxy** (nginx/HAProxy)
2. **Use external database** (not container-based)
3. **Implement connection pooling** at proxy layer
4. **Add caching layer** (Redis) for products

```
[nginx] → [app instance 1]
       → [app instance 2]
       → [app instance 3]
          ↓
      [PostgreSQL]
```

### Database Scaling

- **Read Replicas**: For product queries and reporting
- **Connection Pool Tuning**: Adjust `max` based on load
- **Query Optimization**: Add indexes for slow queries
- **Partitioning**: For very large tables (future)

## Security Considerations

1. **Input Validation**: All requests validated before processing
2. **SQL Injection**: Uses parameterized queries (`$1`, `$2`, etc)
3. **Connection Pooling**: Prevents connection exhaustion attacks
4. **Error Messages**: Generic errors to clients (detailed errors in logs)
5. **Timeout**: Transactions have implicit timeout at connection level

## Testing Architecture

### Unit Tests
- Service layer logic
- Error handling paths

### Integration Tests
- Full request/response cycle
- Transaction rollback scenarios
- Concurrent operations

### Database Tests
- Schema integrity
- Constraint enforcement
- Index effectiveness

## Future Enhancements

1. **Caching Layer**: Redis for product listings
2. **Event Publishing**: Publish order events to message queue
3. **Read Replicas**: Separate read queries from writes
4. **Saga Pattern**: For distributed transactions across microservices
5. **Circuit Breaker**: Handle payment provider failures gracefully
6. **Rate Limiting**: Prevent abuse
7. **API Versioning**: Support multiple API versions
8. **Monitoring**: Prometheus metrics, Grafana dashboards

## References

- PostgreSQL Documentation: https://www.postgresql.org/docs/
- ACID Properties: https://en.wikipedia.org/wiki/ACID
- Connection Pooling: https://wiki.postgresql.org/wiki/Number_Of_Database_Connections
- Transaction Isolation: https://www.postgresql.org/docs/current/transaction-iso.html

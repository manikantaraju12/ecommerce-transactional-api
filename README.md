# E-Commerce Transactional API

A robust, production-grade e-commerce order processing API built with Node.js, Express, and PostgreSQL. This project implements ACID-compliant database transactions, manages concurrency with optimistic locking, and ensures data consistency across complex operations.

## Project Overview

This API demonstrates best practices for building reliable backend systems where data integrity is non-negotiable. It handles complex workflows including inventory management, payment processing, and order lifecycle management—all within atomic database transactions to prevent data corruption.

### Key Features

- **ACID-Compliant Transactions**: All critical operations (order creation, cancellation) are performed atomically
- **Optimistic Locking**: Handles concurrent modifications using version columns to prevent race conditions
- **Health Checks**: Built-in health endpoints for service and database connectivity verification
- **Connection Pooling**: Efficient database connection management for high throughput
- **Structured Logging**: JSON-formatted logs for debugging and monitoring
- **Docker & Docker Compose**: Complete containerization for easy deployment
- **Idempotent Operations**: Safe to retry without side effects (e.g., canceling an already-canceled order)

## Architecture

### Project Structure

```
ecommerce-transactional-api/
├── src/
│   ├── server.js              # Main application entry point
│   ├── db.js                  # Database connection pool
│   ├── routes/
│   │   ├── health.js          # Health check endpoint
│   │   ├── products.js        # Product listing endpoint
│   │   └── orders.js          # Order management endpoints
│   ├── services/
│   │   └── orderService.js    # Business logic layer with transactions
│   └── utils/
│       └── logger.js          # Structured logging utility
├── db/
│   └── seeds/
│       ├── 01-schema.sql      # Database schema
│       └── 02-seed-data.sql   # Initial seed data
├── Dockerfile                 # Application container image
├── docker-compose.yml         # Container orchestration
├── .env.example               # Environment variables template
├── submission.json            # Test data configuration
├── package.json               # Node.js dependencies
└── README.md                  # This file
```

### Technology Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: PostgreSQL 13+
- **Containerization**: Docker & Docker Compose
- **Connection Pooling**: Node-postgres (pg)
- **Logging**: Custom JSON-based logger

## Getting Started

### Prerequisites

- Docker and Docker Compose installed
- Git

### Installation & Running

1. **Clone the repository** (or extract the project):

```bash
cd ecommerce-transactional-api
```

2. **Create .env file** from template:

```bash
cp .env.example .env
```

The `.env` file should contain:
```
API_PORT=8080
DATABASE_URL=postgresql://ecommerce_user:ecommerce_password@db:5432/ecommerce_db
DB_USER=ecommerce_user
DB_PASSWORD=ecommerce_password
DB_NAME=ecommerce_db
DB_HOST=db
DB_PORT=5432
NODE_ENV=production
```

3. **Build and start services**:

```bash
docker-compose up --build
```

This command will:
- Build the application Docker image
- Start PostgreSQL database with automatic schema initialization
- Apply seed data automatically
- Start the Express application
- Perform health checks on both services

### Verification

Once the services are up:

1. **Check health endpoint**:
```bash
curl http://localhost:8080/health
```

Expected response:
```json
{
  "status": "ok",
  "db": "healthy"
}
```

2. **List products**:
```bash
curl http://localhost:8080/api/products
```

3. **Services are ready** when both report healthy status in docker-compose logs

## API Endpoints

### Health Check

**GET /health**

Check service and database connectivity status.

**Response (200 OK):**
```json
{
  "status": "ok",
  "db": "healthy"
}
```

**Response (503 Service Unavailable):**
```json
{
  "status": "error",
  "db": "unhealthy"
}
```

### List Products

**GET /api/products**

Retrieve all available products in the catalog.

**Response (200 OK):**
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
  }
]
```

### Create Order

**POST /api/orders**

Create a new order with inventory reservation and payment processing—all within a single atomic transaction.

**Request Body:**
```json
{
  "userId": 1,
  "items": [
    {
      "productId": 1,
      "quantity": 2
    },
    {
      "productId": 2,
      "quantity": 1
    }
  ]
}
```

**Response (201 Created):**
```json
{
  "orderId": 1,
  "status": "processing",
  "totalAmount": 2059.97
}
```

**Response (400 Bad Request):**
```json
{
  "error": "Insufficient stock for product 1. Requested: 10, Available: 5"
}
```

### Transaction Guarantees

When creating an order, the system:
1. Starts a database transaction
2. Validates user exists
3. For each item:
   - Locks the product row (`FOR UPDATE`)
   - Checks if sufficient stock exists
   - Reserves inventory (decreases stock)
4. Creates the order record
5. Creates order item records
6. Processes payment (simulated)
7. Commits the transaction

If any step fails, the entire transaction is rolled back, ensuring:
- No partial orders in the database
- Stock is never decremented without an order
- No payment records exist without corresponding orders

### Get Order Details

**GET /api/orders/:orderId**

Retrieve detailed information about a specific order, including user and items.

**Response (200 OK):**
```json
{
  "orderId": 1,
  "status": "processing",
  "totalAmount": 2059.97,
  "createdAt": "2024-01-27T15:30:45.123Z",
  "user": {
    "id": 1,
    "email": "john.doe@example.com"
  },
  "items": [
    {
      "productId": 1,
      "productName": "Laptop",
      "quantity": 2,
      "price": 999.99
    }
  ]
}
```

### Cancel Order

**PUT /api/orders/:orderId/cancel**

Cancel an existing order and restore product inventory—atomically and idempotently.

**Response (200 OK):**
```json
{
  "orderId": 1,
  "status": "cancelled"
}
```

**Idempotency Guarantee:**

If an order is already cancelled, calling this endpoint again:
- Returns success (200 OK)
- Does NOT restore inventory twice
- Database state remains unchanged

This makes the operation safe to retry on network failures.

### Transaction Guarantees for Cancellation

When canceling an order, the system:
1. Starts a transaction
2. Locks the order row
3. Checks if order can be cancelled (not already shipped/delivered)
4. For idempotent operation: if already cancelled, returns success without changes
5. For each order item:
   - Locks the product row
   - Restores inventory (increases stock)
6. Updates order status to `cancelled`
7. Commits the transaction

If any step fails, the entire transaction is rolled back.

## Database Schema

### users Table

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### products Table

```sql
CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  stock INTEGER NOT NULL CHECK (stock >= 0),
  version INTEGER DEFAULT 1,  -- For optimistic locking
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### orders Table

```sql
CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  total_amount DECIMAL(10, 2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

### order_items Table

```sql
CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
);
```

### payments Table

```sql
CREATE TABLE payments (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);
```

## Seed Data

The database is automatically seeded with:

**Users:**
- ID: 1, Email: john.doe@example.com
- ID: 2, Email: jane.smith@example.com

**Products:**
- ID: 1, Name: Laptop, Price: 999.99, Stock: 5
- ID: 2, Name: Wireless Mouse, Price: 29.99, Stock: 15
- ID: 3, Name: USB-C Cable, Price: 9.99, Stock: 0 (out of stock)
- ID: 4, Name: Mechanical Keyboard, Price: 149.99, Stock: 8
- ID: 5, Name: Monitor, Price: 299.99, Stock: 3

## Concurrency Handling

This application uses **Optimistic Locking** to handle concurrent modifications safely:

- Each product has a `version` column that increments on every update
- When updating stock, the transaction includes `WHERE version = ?`
- If another transaction modified the product, the version won't match, and the update fails
- The application catches this and rolls back the entire order transaction
- The client can retry the order with current inventory levels

**Example Scenario:**
```
Transaction A: SELECT stock=10, version=1 for Product X
Transaction B: SELECT stock=10, version=1 for Product X
Transaction B: UPDATE stock=8, version=2 WHERE version=1 ✓ (commits)
Transaction A: UPDATE stock=8, version=2 WHERE version=1 ✗ (fails - version changed)
Transaction A: Rollback entire order, return error to client
```

## Transactional Isolation

All order-related operations use `READ COMMITTED` isolation level:

- **Prevents dirty reads**: Only sees committed data
- **Allows non-repeatable reads and phantom reads**: But for order operations, this is acceptable
- **Better performance**: Lower locking overhead compared to higher isolation levels

This is suitable for most e-commerce scenarios. For complex reporting requiring stricter isolation, consider `REPEATABLE READ` or `SERIALIZABLE`.

## Structured Logging

All operations are logged in JSON format with key events:

```json
{
  "timestamp": "2024-01-27T15:30:45.123Z",
  "level": "INFO",
  "message": "TRANSACTION_START",
  "transactionId": "order-1706353845123",
  "userId": 1
}
```

Log events include:
- `TRANSACTION_START`: Transaction begins
- `INVENTORY_CHECK_START/SUCCESS`: Stock validation
- `STOCK_RESERVED`: Inventory decremented
- `CREATE_ORDER_START/CREATED`: Order record created
- `ORDER_ITEMS_CREATED`: Line items added
- `PAYMENT_PROCESSING_START/SUCCEEDED`: Payment processed
- `TRANSACTION_COMMIT`: Changes persisted
- `TRANSACTION_ROLLBACK`: Changes reverted on error

## Testing the Application

### Test Case 1: Create a Successful Order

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

Expected: 201 Created with order details

### Test Case 2: Order with Insufficient Stock (Rollback Test)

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

Expected: 400 Bad Request with error message. Database should show no new order.

### Test Case 3: Idempotent Order Cancellation

```bash
# Create and get order ID
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"userId": 1, "items": [{"productId": 2, "quantity": 1}]}'

# Note the orderId from response

# Cancel first time
curl -X PUT http://localhost:8080/api/orders/1/cancel

# Cancel again (should succeed without restoring stock twice)
curl -X PUT http://localhost:8080/api/orders/1/cancel
```

Expected: Both requests return 200 OK. Stock restored only once.

## Production Deployment

### Docker Compose Up

All services start with health checks and proper dependency ordering:

```bash
docker-compose up --build
```

### Scaling Considerations

1. **Connection Pool**: Configured with default pg pool settings. Adjust in `src/db.js` for high concurrency
2. **Database**: Consider read replicas for reporting queries
3. **Caching**: Add Redis for product listings (low-frequency changes)
4. **Load Balancing**: Use reverse proxy (nginx) before multiple app instances

### Environment Variables

Configure these for different environments:

```
API_PORT - Application listening port
DATABASE_URL - Full PostgreSQL connection string
DB_USER, DB_PASSWORD, DB_NAME, DB_HOST, DB_PORT - Connection details
NODE_ENV - development or production
```

## Best Practices Implemented

1. **Service Layer Architecture**: Business logic separated in `orderService.js`
2. **Error Handling**: Graceful error responses with appropriate HTTP status codes
3. **Logging**: All critical operations logged for debugging
4. **Connection Management**: Proper pooling and cleanup
5. **Transactions**: Explicit transaction control with rollback on errors
6. **Concurrency**: Optimistic locking for safe parallel operations
7. **Idempotency**: Cancellation operation is safe to retry
8. **Input Validation**: Request payloads validated before processing

## Troubleshooting

### Database Connection Issues

Check logs: `docker-compose logs db`

Verify PostgreSQL is healthy: `docker-compose ps`

### Health Check Failing

Ensure database is fully initialized (can take 30 seconds)

Check connection string in `.env`

### Slow Queries

Review created indexes in `01-schema.sql`

Check PostgreSQL slow query logs

### Port Already in Use

Change `API_PORT` in `.env` to an available port

## FAQ

**Q: Can I use a different database?**
A: The schema is PostgreSQL-specific (particularly transaction handling). For other databases, migrations would be needed.

**Q: How do I test payment failure scenarios?**
A: Modify `orderService.js` to throw an error during payment processing. This will trigger transaction rollback.

**Q: Is password hashing implemented?**
A: The seed data uses placeholder hashes. In production, use bcrypt for password hashing in authentication.

**Q: Can I cancel shipped orders?**
A: By design, no. Only pending/processing orders can be cancelled (see `orderService.js`).

## License

MIT

# Quick Reference Guide

## Starting the Application

### Windows (PowerShell)
```powershell
cd c:\Users\SRI\Desktop\ecommerce-transactional-api
.\setup.bat
```

### Linux/Mac (Bash)
```bash
cd ~/Desktop/ecommerce-transactional-api
chmod +x setup.sh
./setup.sh
```

### Manual Start
```bash
cp .env.example .env
docker-compose up --build
```

## Stopping the Application

```bash
docker-compose down
```

To remove persistent data:
```bash
docker-compose down -v
```

## Database Access

### Connect to PostgreSQL

```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db
```

Common queries:

```sql
-- List all users
SELECT * FROM users;

-- List all products with stock
SELECT id, name, price, stock FROM products;

-- List all orders
SELECT id, user_id, status, total_amount, created_at FROM orders;

-- Get order with all items
SELECT o.*, oi.product_id, oi.quantity, oi.price
FROM orders o
LEFT JOIN order_items oi ON o.id = oi.order_id
WHERE o.id = 1;

-- Check payments
SELECT * FROM payments;
```

## Testing API Endpoints

### Health Check
```bash
curl http://localhost:8080/health
```

### Get Products
```bash
curl http://localhost:8080/api/products
```

### Create Order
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

### Get Order Details
```bash
curl http://localhost:8080/api/orders/1
```

### Cancel Order
```bash
curl -X PUT http://localhost:8080/api/orders/1/cancel
```

## Logs

### View Application Logs
```bash
docker-compose logs app
```

### View Database Logs
```bash
docker-compose logs db
```

### Watch Logs in Real-Time
```bash
docker-compose logs -f app
```

### View Last N Lines
```bash
docker-compose logs --tail=50 app
```

## Environment Variables

### To Change API Port

1. Edit `.env`:
```
API_PORT=3000
```

2. Restart services:
```bash
docker-compose restart
```

### To Change Database Credentials

1. Edit `.env`:
```
DB_USER=myuser
DB_PASSWORD=mypassword
```

2. Rebuild and restart:
```bash
docker-compose down -v
docker-compose up --build
```

## Docker Management

### View Running Containers
```bash
docker-compose ps
```

### View Container Stats
```bash
docker stats
```

### Rebuild Images
```bash
docker-compose build --no-cache
```

### Remove All Services
```bash
docker-compose down
```

### View Detailed Logs
```bash
docker-compose logs -f --tail=100
```

## Debugging

### Check Health Status
```bash
curl http://localhost:8080/health -v
```

### Test Database Connection
```bash
docker-compose exec db pg_isready -U ecommerce_user -d ecommerce_db
```

### Run SQL Query
```bash
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "SELECT version();"
```

### Inspect Network
```bash
docker network ls
docker network inspect ecommerce-transactional-api_ecommerce-network
```

## Resetting the Database

### Option 1: Complete Reset
```bash
docker-compose down -v
docker-compose up --build
```

### Option 2: Rebuild Only
```bash
docker-compose build --no-cache app
docker-compose up
```

### Option 3: Restart Services
```bash
docker-compose restart
```

## Performance Testing

### Simple Load Test with Apache Bench
```bash
ab -n 100 -c 10 http://localhost:8080/api/products
```

### Concurrent Order Creation
```bash
for i in {1..10}; do
  curl -X POST http://localhost:8080/api/orders \
    -H "Content-Type: application/json" \
    -d '{"userId":1,"items":[{"productId":1,"quantity":1}]}' &
done
wait
```

## File Structure Reference

```
ecommerce-transactional-api/
├── src/                          # Application code
│   ├── server.js                # Main entry point
│   ├── db.js                    # Database config
│   ├── routes/                  # HTTP endpoints
│   │   ├── health.js
│   │   ├── products.js
│   │   └── orders.js
│   ├── services/                # Business logic
│   │   └── orderService.js
│   └── utils/                   # Utilities
│       └── logger.js
├── db/
│   └── seeds/                   # Database initialization
│       ├── 01-schema.sql        # Tables & indexes
│       └── 02-seed-data.sql     # Sample data
├── Dockerfile                   # App container
├── docker-compose.yml           # Orchestration
├── .env.example                 # Config template
├── .env                         # Runtime config (git ignored)
├── package.json                 # Dependencies
├── submission.json              # Test data reference
├── README.md                    # Documentation
├── ARCHITECTURE.md              # Architecture details
├── TESTING.md                   # Test scenarios
└── QUICK_REFERENCE.md          # This file
```

## Common Issues

### "Address already in use"
- Port 8080 is occupied
- Solution: Change `API_PORT` in `.env` or stop other services

### "Cannot connect to database"
- Wait 30-60 seconds for database initialization
- Check: `docker-compose logs db`

### "Seed data not loading"
- Verify seed files exist: `db/seeds/*.sql`
- Check: `docker-compose logs db | grep seed`

### "Health check failing"
- Verify containers are running: `docker-compose ps`
- Check application logs: `docker-compose logs app`
- Test connection: `curl http://localhost:8080/health -v`

### "Transaction rollback"
- Check logs for detailed error message
- Verify inventory availability
- Check SQL constraints in schema

## Performance Tips

1. **Add Indexes**: Already included for common queries
2. **Connection Pooling**: Enabled by default (max 20)
3. **Query Optimization**: Use JOINs in retrieval endpoints
4. **Caching**: Consider Redis for product listings
5. **Monitoring**: Structured logs help identify bottlenecks

## Version Information

- Node.js: 18+
- Express.js: 4.18.2+
- PostgreSQL: 13+
- pg (driver): 8.11.3+

## Support Resources

- PostgreSQL Docs: https://www.postgresql.org/docs/
- Express.js Docs: https://expressjs.com/
- Docker Docs: https://docs.docker.com/
- Node.js Docs: https://nodejs.org/docs/

## Next Steps

1. Start services: `docker-compose up --build`
2. Test health: `curl http://localhost:8080/health`
3. Review TESTING.md for comprehensive test scenarios
4. Read ARCHITECTURE.md for technical details
5. Check application logs: `docker-compose logs -f app`

## Tips for Development

- Use `docker-compose logs -f` to watch logs
- Database changes persist via Docker volumes
- Restart app only: `docker-compose restart app`
- Reset database: `docker-compose down -v && docker-compose up`
- Access psql: `docker-compose exec db psql -U ecommerce_user -d ecommerce_db`

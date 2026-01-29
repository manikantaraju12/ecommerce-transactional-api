# E-Commerce Transactional API - Project Index

**Project Root Folder**: `ecommerce-transactional-api`

## 📁 Project Structure

```
ecommerce-transactional-api/
│
├── 📄 README.md                    # Main documentation (START HERE)
├── 📄 COMPLETION_SUMMARY.md        # Project completion checklist
├── 📄 QUICK_REFERENCE.md          # Common commands and quick start
├── 📄 ARCHITECTURE.md             # Technical architecture details
├── 📄 TESTING.md                  # Comprehensive test scenarios
│
├── 🐳 Docker Configuration
│   ├── Dockerfile                 # Application container image
│   ├── docker-compose.yml         # Service orchestration
│   ├── setup.sh                   # Linux/Mac setup script
│   └── setup.bat                  # Windows setup script
│
├── ⚙️ Configuration
│   ├── .env.example               # Environment variables template
│   ├── .gitignore                 # Git ignore patterns
│   └── package.json               # Node.js dependencies
│
├── 🔧 Application (src/)
│   ├── server.js                  # Main Express application
│   ├── db.js                      # Database connection pool
│   │
│   ├── routes/                    # HTTP Route Handlers
│   │   ├── health.js             # GET /health
│   │   ├── products.js           # GET /api/products
│   │   └── orders.js             # POST/GET/PUT /api/orders/*
│   │
│   ├── services/                  # Business Logic Layer
│   │   └── orderService.js       # Order operations with transactions
│   │
│   └── utils/                     # Utilities
│       └── logger.js             # JSON structured logging
│
├── 💾 Database (db/)
│   └── seeds/                     # Database Initialization
│       ├── 01-schema.sql         # Tables, constraints, indexes
│       └── 02-seed-data.sql      # Sample users and products
│
└── 📋 Submission Files
    └── submission.json            # Test data reference
```

## 🚀 Getting Started (3 Steps)

### 1. Setup
**Windows PowerShell:**
```powershell
cd c:\Users\SRI\Desktop\ecommerce-transactional-api
.\setup.bat
```

**Linux/Mac:**
```bash
cd ~/Desktop/ecommerce-transactional-api
chmod +x setup.sh
./setup.sh
```

### 2. Wait for Services
Services will start automatically. Wait 2-3 minutes for both app and database to be healthy.

### 3. Test
```bash
curl http://localhost:8080/health
curl http://localhost:8080/api/products
```

## 📚 Documentation Guide

### For Getting Started
- **Start Here**: [README.md](README.md) - Overview, setup, and API documentation

### For Development
- **Architecture**: [ARCHITECTURE.md](ARCHITECTURE.md) - System design and patterns
- **Quick Reference**: [QUICK_REFERENCE.md](QUICK_REFERENCE.md) - Common commands

### For Testing
- **Test Scenarios**: [TESTING.md](TESTING.md) - 13 detailed test cases with verification
- **Completion**: [COMPLETION_SUMMARY.md](COMPLETION_SUMMARY.md) - Requirements checklist

## 🔗 Key Files Reference

### API Implementation
| File | Purpose |
|------|---------|
| `src/server.js` | Express app setup and middleware |
| `src/routes/health.js` | Health check endpoint |
| `src/routes/products.js` | Product listing endpoint |
| `src/routes/orders.js` | Order CRUD operations |
| `src/services/orderService.js` | Transaction logic |
| `src/db.js` | Database connection pool |
| `src/utils/logger.js` | Structured logging |

### Database
| File | Purpose |
|------|---------|
| `db/seeds/01-schema.sql` | Schema, tables, indexes, constraints |
| `db/seeds/02-seed-data.sql` | Initial data (2 users, 5 products) |

### Configuration
| File | Purpose |
|------|---------|
| `.env.example` | Environment variables template |
| `docker-compose.yml` | Service orchestration |
| `Dockerfile` | Application container |
| `package.json` | Node.js dependencies |

### Documentation
| File | Purpose |
|------|---------|
| `README.md` | Main documentation (1000+ lines) |
| `ARCHITECTURE.md` | Technical deep dive (400+ lines) |
| `TESTING.md` | Test scenarios (500+ lines) |
| `QUICK_REFERENCE.md` | Command reference (300+ lines) |
| `COMPLETION_SUMMARY.md` | Completion checklist |

## 🎯 API Endpoints Overview

```
GET    /health                    - Health check
GET    /api/products              - List all products
POST   /api/orders                - Create order (transactional)
GET    /api/orders/:orderId       - Get order details
PUT    /api/orders/:orderId/cancel - Cancel order (idempotent)
```

## ✨ Key Features

- ✅ ACID-compliant transactions
- ✅ Optimistic locking for concurrency
- ✅ Automatic inventory management
- ✅ Idempotent operations
- ✅ Docker containerization
- ✅ Health checks
- ✅ Structured logging
- ✅ Transaction rollback on failure
- ✅ Connection pooling

## 📊 Technology Stack

- **Language**: JavaScript (Node.js 18+)
- **Framework**: Express.js 4.18+
- **Database**: PostgreSQL 13+
- **Driver**: pg 8.11+
- **Containerization**: Docker & Docker Compose
- **Logging**: JSON structured logging

## 🔒 ACID Compliance

| Property | Implementation |
|----------|-----------------|
| **Atomicity** | BEGIN/COMMIT/ROLLBACK - all-or-nothing |
| **Consistency** | CHECK constraints, foreign keys |
| **Isolation** | READ COMMITTED + row locking |
| **Durability** | PostgreSQL WAL + volumes |

## 📋 Verification Checklist

After starting with `docker-compose up --build`:

- [ ] Both app and db containers are healthy (2-3 min)
- [ ] `curl http://localhost:8080/health` returns 200
- [ ] `curl http://localhost:8080/api/products` returns 5 products
- [ ] Can create order: `POST /api/orders` returns 201
- [ ] Can get order details: `GET /api/orders/1` returns 200
- [ ] Can cancel order: `PUT /api/orders/1/cancel` returns 200
- [ ] Second cancellation is idempotent (returns 200, no duplicate restore)
- [ ] Insufficient stock returns 400 and rolls back transaction

## 🛠️ Common Commands

```bash
# Start services
docker-compose up --build

# Stop services
docker-compose down

# View logs
docker-compose logs -f app

# Access database
docker-compose exec db psql -U ecommerce_user -d ecommerce_db

# View database tables
docker-compose exec db psql -U ecommerce_user -d ecommerce_db -c "\dt"

# Reset database
docker-compose down -v
docker-compose up --build
```

## 🚨 Troubleshooting

**Services won't start?**
- Wait 30 seconds (initialization takes time)
- Check: `docker-compose logs`

**Port 8080 already in use?**
- Edit `.env` and change `API_PORT` to different port
- Run: `docker-compose restart app`

**Database connection failing?**
- Ensure `db` service is healthy: `docker-compose ps`
- Check: `docker-compose logs db`

**Health check failing?**
- Wait for containers to initialize (2-3 minutes)
- Test: `curl http://localhost:8080/health -v`

See **QUICK_REFERENCE.md** for more troubleshooting tips.

## 📖 Documentation Flow

1. **New to Project?** → Start with [README.md](README.md)
2. **Want Technical Details?** → Read [ARCHITECTURE.md](ARCHITECTURE.md)
3. **Need to Test?** → Follow [TESTING.md](TESTING.md)
4. **Stuck on Commands?** → Check [QUICK_REFERENCE.md](QUICK_REFERENCE.md)
5. **Verify Completion?** → Review [COMPLETION_SUMMARY.md](COMPLETION_SUMMARY.md)

## 🎓 What You'll Learn

- How ACID transactions work in practice
- Concurrency control strategies (optimistic vs pessimistic locking)
- Transaction rollback and error recovery
- Service layer architecture
- RESTful API design
- Docker containerization
- Database connection pooling
- Structured logging for debugging

## 📞 Project Information

- **Language**: Node.js/JavaScript
- **Framework**: Express.js
- **Database**: PostgreSQL
- **Status**: ✅ Production Ready
- **Documentation**: Comprehensive (2000+ lines)
- **Test Coverage**: 13 scenarios provided

## 🎉 Ready to Deploy!

This project is fully functional and ready for production. All core requirements are met, comprehensive documentation is provided, and thorough testing scenarios are included.

**Next Step**: Follow the "Getting Started" section above or read [README.md](README.md) for detailed documentation.

---

**Last Updated**: January 27, 2025  
**Project Status**: ✅ Complete and Ready for Deployment

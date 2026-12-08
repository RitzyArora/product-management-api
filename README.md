# Product Management API

A RESTful API for managing products built with Express.js and Node.js (ES Modules). Features include full CRUD operations, soft-archive (delete/restore), query filtering, request validation, and comprehensive test coverage.

All responses follow a standard envelope format:
```json
{ "success": true, "data": {...}, "error": null }
```
Errors return:
```json
{ "success": false, "data": null, "error": "Human-readable message" }
```

---

## Prerequisites

- **Node.js** v12.22+ (tested on v12.22.9; v18+ recommended for `--watch` in dev)
- **npm** v8.5+ (v10+ recommended)

---

## Installation

```bash
# Clone the repository
git clone <repository-url>
cd product-management-api

# Install dependencies
npm install
```

> **Note:** This project uses ES Modules (`"type": "module"` in package.json). Ensure your Node version supports ES Modules (v12.17+).

---

## Running the Server

```bash
# Production
npm start

# Development (auto-reload on changes, requires Node 18+)
npm run dev
```

The server starts on **http://localhost:3000** by default (configurable via `PORT` env var).

---

## Running Tests

```bash
# Run all tests (unit + integration)
npm test

# Run tests with coverage report (text + HTML)
npm run test:coverage
```

Coverage reports are generated in the `coverage/` directory.

---

## API Endpoints

| Method | Path | Description | Status Codes | Example curl |
|--------|------|-------------|--------------|--------------|
| GET | `/products` | List all non-archived products (with optional filters) | 200, 500 | `curl http://localhost:3000/products` |
| GET | `/products/:id` | Get a single product by UUID | 200, 404, 500 | `curl http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000` |
| POST | `/products` | Create a new product | 201, 400, 409, 422, 500 | `curl -X POST http://localhost:3000/products -H "Content-Type: application/json" -d '{"name":"Wireless Mouse","sku":"WM-001","price":29.99}'` |
| PATCH | `/products/:id` | Partially update a product | 200, 400, 404, 422, 500 | `curl -X PATCH http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000 -H "Content-Type: application/json" -d '{"price":24.99,"stock":45}'` |
| DELETE | `/products/:id` | Soft-archive a product (sets archivedAt) | 200, 404, 500 | `curl -X DELETE http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000` |
| DELETE | `/products/:id/restore` | Restore an archived product (clears archivedAt) | 200, 404, 500 | `curl -X DELETE http://localhost:3000/products/550e8400-e29b-41d4-a716-446655440000/restore` |

**Status Codes:**
- `200` OK — Successful GET, PATCH, DELETE, RESTORE
- `201` Created — Successful POST
- `400` Bad Request — Missing required fields, empty body, or invalid types
- `404` Not Found — Product doesn't exist or is archived
- `409` Conflict — SKU already exists (POST only)
- `422` Unprocessable Entity — Semantic validation error (e.g., price ≤ 0, > 2 decimals)
- `500` Internal Server Error

---

## Query Parameters for GET /products

All parameters are optional and can be combined.

| Parameter | Type | Description | Example |
|-----------|------|-------------|---------|
| `category` | string | Filter by category: `electronics`, `clothing`, `food`, `books`, `other` | `?category=electronics` |
| `status` | string | Filter by status: `active`, `inactive`, `discontinued` | `?status=active` |
| `minPrice` | number | Minimum price (inclusive) | `?minPrice=10` |
| `maxPrice` | number | Maximum price (inclusive) | `?maxPrice=100` |
| `inStock` | string (enum) | `"true"` → stock > 0; `"false"` → stock === 0 | `?inStock=true` |
| `search` | string | Case-insensitive partial match on name, SKU, or description | `?search=wireless` |

> **Note:** `inStock` accepts string values `"true"` or `"false"` (not JSON booleans).

**Combined example:**
```bash
curl "http://localhost:3000/products?category=electronics&minPrice=10&maxPrice=100&inStock=true&search=mouse"
```

---

## Error Response Examples

All error responses follow the envelope format:

```json
{ "success": false, "data": null, "error": "Human-readable message" }
```

| Status | Scenario | Example Error |
|--------|----------|---------------|
| 400 | Missing required field | `"name is required and must be a non-empty string"` |
| 400 | Empty request body (PATCH) | `"Request body cannot be empty"` |
| 400 | Invalid category enum | `"category must be one of: electronics, clothing, food, books, other"` |
| 409 | Duplicate SKU | `"sku must be unique"` |
| 422 | Price ≤ 0 or > 2 decimals | `"price must be a positive number with up to 2 decimal places"` |
| 422 | Negative stock | `"stock must be a non-negative integer"` |
| 404 | Product not found/archived | `"Product not found"` |
| 500 | Server error | `"Internal server error"` |

---

## Product Schema

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | string (UUID v4) | Auto-generated | Unique identifier |
| `name` | string | Yes | Product name (non-empty, trimmed) |
| `sku` | string | Yes | Stock Keeping Unit (unique, non-empty, trimmed) |
| `description` | string | No | Product description (default: `""`, trimmed) |
| `category` | string | No | One of: `electronics`, `clothing`, `food`, `books`, `other` (default: `"other"`) |
| `price` | number | Yes | Positive number ≥ 0.01, max 2 decimal places (e.g., 29.99) |
| `stock` | integer | No | Non-negative integer (default: `0`) |
| `status` | string | No | One of: `active`, `inactive`, `discontinued` (default: `"active"`) |
| `createdAt` | string (ISO 8601) | Auto-generated | Creation timestamp |
| `archivedAt` | string (ISO 8601) \| null | Auto-managed | Soft-delete timestamp; `null` = active |

---

## Project Folder Structure

```
product-management-api/
├── src/
│   ├── app.js                 # Express app factory
│   ├── index.js               # Entry point (starts server on port 3000)
│   ├── controllers/
│   │   └── productController.js   # 6 Express handlers (JSDoc documented)
│   ├── middleware/
│   │   ├── catchAsync.js      # Async error wrapper
│   │   └── errorHandler.js    # Global error handler
│   ├── models/
│   │   └── product.js         # In-memory Map store + 8 model functions (JSDoc documented)
│   ├── routes/
│   │   └── products.js        # Express Router with 6 endpoints
│   └── validators/
│       └── productValidator.js # express-validator chains
├── tests/
│   ├── product.model.test.js  # 27 unit tests
│   ├── products.api.test.js   # 29 integration tests (supertest)
│   ├── run-instrumented.js    # Coverage entry point
│   └── test/product.model.test.js  # 3 original archive tests
├── coverage/                  # nyc HTML/text reports (generated)
├── instrumented/              # nyc-instrumented source (generated)
├── .nyc_output/               # Raw coverage data (generated)
├── babel.config.json          # Babel config for nyc ESM support
├── package.json
└── package-lock.json
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP server port |
| `NODE_ENV` | `development` | Environment mode (`development`, `production`, `test`) |

Example:
```bash
PORT=8080 NODE_ENV=production npm start
```

---

## Contributing

1. Fork the repository and create a feature branch
2. Write tests for new functionality
3. Ensure all tests pass (`npm test`) and coverage does not decrease
4. Follow existing code style (ES Modules, JSDoc comments, catchAsync pattern)
5. Submit a pull request with a clear description of changes

---

## License

MIT License — feel free to use, modify, and distribute.
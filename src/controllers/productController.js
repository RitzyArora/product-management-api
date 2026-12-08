import { productModel } from '../models/product.js';
import { catchAsync } from '../middleware/catchAsync.js';

function createResponse(success, data = null, error = null) {
  const response = { success };
  if (data !== null) response.data = data;
  if (error !== null) response.error = error;
  return response;
}

/**
 * GET /products
 * Retrieves all non-archived products with optional query filters.
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Request['query']} req.query - Query parameters
 * @param {string} [req.query.category] - Filter by category (electronics, clothing, food, books, other)
 * @param {string} [req.query.status] - Filter by status (active, inactive, discontinued)
 * @param {string} [req.query.minPrice] - Minimum price (inclusive)
 * @param {string} [req.query.maxPrice] - Maximum price (inclusive)
 * @param {string} [req.query.inStock] - "true" or "false" to filter by stock > 0
 * @param {string} [req.query.search] - Case-insensitive search on name, SKU, description
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express next middleware function
 * @returns {Promise<void>}
 * @response 200 - Success with array of products
 * @response 500 - Internal server error (passed to next)
 */
export const getProducts = catchAsync(async (req, res) => {
  const filters = {
    category: req.query.category,
    status: req.query.status,
    minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
    maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    inStock: req.query.inStock,
    search: req.query.search
  };

  const products = productModel.findAll(filters);
  res.json(createResponse(true, products));
});

/**
 * GET /products/:id
 * Retrieves a single product by UUID.
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Request['params']} req.params - Route parameters
 * @param {string} req.params.id - Product UUID (v4)
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express next middleware function
 * @returns {Promise<void>}
 * @response 200 - Success with product object
 * @response 404 - Product not found or archived
 * @response 500 - Internal server error (passed to next)
 */
export const getProductById = catchAsync(async (req, res) => {
  const { id } = req.params;
  const product = productModel.findById(id);

  if (!product) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, product));
});

/**
 * POST /products
 * Creates a new product.
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Request['body']} req.body - Product data
 * @param {string} req.body.name - Required, non-empty string
 * @param {string} req.body.sku - Required, non-empty string; must be unique
 * @param {string} [req.body.description] - Optional description
 * @param {string} [req.body.category='other'] - One of: electronics, clothing, food, books, other
 * @param {number} req.body.price - Required, positive number with up to 2 decimal places
 * @param {number} [req.body.stock=0] - Optional, non-negative integer
 * @param {string} [req.body.status='active'] - One of: active, inactive, discontinued
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express next middleware function
 * @returns {Promise<void>}
 * @response 201 - Created with product object (includes id, createdAt, archivedAt: null)
 * @response 400 - Validation error (missing required fields, invalid types, price <= 0, price > 2 decimals)
 * @response 409 - SKU already exists
 * @response 500 - Internal server error (passed to next)
 */
export const createProduct = catchAsync(async (req, res) => {
  try {
    const product = productModel.create(req.body);
    res.status(201).json(createResponse(true, product));
  } catch (err) {
    if (err.message.includes('sku must be unique')) {
      return res.status(409).json(createResponse(false, null, err.message));
    }
    throw err;
  }
});

/**
 * PATCH /products/:id
 * Partially updates a product.
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Request['params']} req.params - Route parameters
 * @param {string} req.params.id - Product UUID (v4)
 * @param {import('express').Request['body']} req.body - Fields to update (all optional)
 * @param {string} [req.body.name] - Non-empty string
 * @param {string} [req.body.sku] - Non-empty string; must remain unique if changed (ignored if sent)
 * @param {string} [req.body.description] - String or empty
 * @param {string} [req.body.category] - One of: electronics, clothing, food, books, other
 * @param {number} [req.body.price] - Positive number with up to 2 decimal places
 * @param {number} [req.body.stock] - Non-negative integer
 * @param {string} [req.body.status] - One of: active, inactive, discontinued
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express next middleware function
 * @returns {Promise<void>}
 * @response 200 - Success with updated product
 * @response 400 - Empty body or validation error
 * @response 404 - Product not found or archived
 * @response 500 - Internal server error (passed to next)
 * @note id and sku in body are ignored (immutable)
 * @note Archived products (archivedAt !== null) cannot be updated
 */
export const updateProduct = catchAsync(async (req, res) => {
  const { id } = req.params;

  // Check for empty body
  if (!req.body || Object.keys(req.body).length === 0) {
    return res.status(400).json(createResponse(false, null, 'Request body cannot be empty'));
  }

  // Prevent updating id and sku
  const { sku, id: bodyId, ...allowedPatch } = req.body;

  const product = productModel.update(id, allowedPatch);

  if (!product) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, product));
});

/**
 * DELETE /products/:id
 * Soft-archives a product (sets archivedAt timestamp).
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Request['params']} req.params - Route parameters
 * @param {string} req.params.id - Product UUID (v4)
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express next middleware function
 * @returns {Promise<void>}
 * @response 200 - Success with confirmation message
 * @response 404 - Product not found or already archived
 * @response 500 - Internal server error (passed to next)
 * @note Does not remove record — sets archivedAt to current timestamp
 * @note Archived products excluded from GET /products and GET /products/:id
 */
export const deleteProduct = catchAsync(async (req, res) => {
  const { id } = req.params;
  const deleted = productModel.delete(id);

  if (!deleted) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, { message: 'Product deleted successfully' }));
});

/**
 * DELETE /products/:id/restore
 * Restores a previously archived product (clears archivedAt).
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Request['params']} req.params - Route parameters
 * @param {string} req.params.id - Product UUID (v4)
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express next middleware function
 * @returns {Promise<void>}
 * @response 200 - Success with restored product object (archivedAt: null)
 * @response 404 - Product not found or never archived
 * @response 500 - Internal server error (passed to next)
 * @note Only works on products with archivedAt !== null
 * @note Restored products reappear in GET /products and GET /products/:id
 */
export const restoreProduct = catchAsync(async (req, res) => {
  const { id } = req.params;
  const product = productModel.restore(id);

  if (!product) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, product));
});
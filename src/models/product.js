import { v4 as uuidv4 } from 'uuid';

const VALID_CATEGORIES = ['electronics', 'clothing', 'food', 'books', 'other'];
const VALID_STATUSES = ['active', 'inactive', 'discontinued'];

const products = new Map();

function validateProduct(data, isUpdate = false) {
  const errors = [];

  if (!isUpdate) {
    if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
      errors.push('name is required and must be a non-empty string');
    }
    if (!data.sku || typeof data.sku !== 'string' || data.sku.trim() === '') {
      errors.push('sku is required and must be a non-empty string');
    }
  } else {
    if (data.name !== undefined && (typeof data.name !== 'string' || data.name.trim() === '')) {
      errors.push('name must be a non-empty string');
    }
    if (data.sku !== undefined && (typeof data.sku !== 'string' || data.sku.trim() === '')) {
      errors.push('sku must be a non-empty string');
    }
  }

  if (data.description !== undefined && data.description !== null && typeof data.description !== 'string') {
    errors.push('description must be a string');
  }

  if (data.category !== undefined) {
    if (!VALID_CATEGORIES.includes(data.category)) {
      errors.push(`category must be one of: ${VALID_CATEGORIES.join(', ')}`);
    }
  }

  if (data.price !== undefined) {
    if (typeof data.price !== 'number' || data.price <= 0 || !Number.isInteger(Math.round(data.price * 100))) {
      errors.push('price must be a positive number with up to 2 decimal places');
    }
  }

  if (data.stock !== undefined) {
    if (!Number.isInteger(data.stock) || data.stock < 0) {
      errors.push('stock must be a non-negative integer');
    }
  }

  if (data.status !== undefined) {
    if (!VALID_STATUSES.includes(data.status)) {
      errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}`);
    }
  }

  return errors;
}

/**
 * Retrieves all non-archived products, optionally filtered.
 * @param {Object} [filters={}] - Filter criteria
 * @param {string} [filters.category] - Filter by category (electronics, clothing, food, books, other)
 * @param {string} [filters.status] - Filter by status (active, inactive, discontinued)
 * @param {number} [filters.minPrice] - Minimum price (inclusive)
 * @param {number} [filters.maxPrice] - Maximum price (inclusive)
 * @param {boolean|string} [filters.inStock] - true/false or "true"/"false": stock > 0 vs stock === 0
 * @param {string} [filters.search] - Case-insensitive partial match on name, SKU, or description
 * @returns {Array<Object>} Array of product objects (archived products excluded)
 */
function findAll(filters = {}) {
  let result = Array.from(products.values()).filter(p => p.archivedAt === null);

  if (filters.category) {
    result = result.filter(p => p.category === filters.category);
  }

  if (filters.status) {
    result = result.filter(p => p.status === filters.status);
  }

  if (filters.minPrice !== undefined) {
    result = result.filter(p => p.price >= filters.minPrice);
  }

  if (filters.maxPrice !== undefined) {
    result = result.filter(p => p.price <= filters.maxPrice);
  }

  if (filters.inStock !== undefined) {
    const inStock = filters.inStock === 'true' || filters.inStock === true;
    result = result.filter(p => inStock ? p.stock > 0 : p.stock === 0);
  }

  if (filters.search) {
    const searchLower = filters.search.toLowerCase();
    result = result.filter(p =>
      p.name.toLowerCase().includes(searchLower) ||
      p.sku.toLowerCase().includes(searchLower) ||
      (p.description && p.description.toLowerCase().includes(searchLower))
    );
  }

  return result;
}

/**
 * Retrieves a single product by its UUID.
 * @param {string} id - Product UUID (v4)
 * @returns {Object|null} Product object if found and not archived, otherwise null
 * @throws Never throws; returns null for missing or archived products
 */
function findById(id) {
  const product = products.get(id);
  if (!product || product.archivedAt !== null) {
    return null;
  }
  return product;
}

/**
 * Retrieves a single product by its SKU.
 * @param {string} sku - Product SKU (unique identifier)
 * @returns {Object|null} Product object if found (including archived), otherwise null
 * @throws Never throws; returns null for missing products
 * @note Does not exclude archived products — searches entire store
 */
function findBySku(sku) {
  for (const product of products.values()) {
    if (product.sku === sku) {
      return product;
    }
  }
  return null;
}

/**
 * Creates a new product with auto-generated UUID and timestamps.
 * @param {Object} data - Product data
 * @param {string} data.name - Required, non-empty string
 * @param {string} data.sku - Required, non-empty string; must be unique across all products
 * @param {string} [data.description=''] - Optional description
 * @param {string} [data.category='other'] - Must be one of: electronics, clothing, food, books, other
 * @param {number} data.price - Required, positive number with up to 2 decimal places
 * @param {number} [data.stock=0] - Optional, non-negative integer
 * @param {string} [data.status='active'] - Must be one of: active, inactive, discontinued
 * @returns {Object} The created product with id, createdAt, and archivedAt: null
 * @throws {Error} If validation fails (missing required fields, invalid types, price <= 0, price > 2 decimals)
 * @throws {Error} If SKU already exists ("sku must be unique")
 * @note SKU uniqueness is enforced globally (including archived products)
 * @note createdAt is set to current timestamp; archivedAt defaults to null
 */
function create(data) {
  const errors = validateProduct(data);
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }

  if (findBySku(data.sku)) {
    throw new Error('sku must be unique');
  }

  const product = {
    id: uuidv4(),
    name: data.name.trim(),
    sku: data.sku.trim(),
    description: data.description ? data.description.trim() : '',
    category: data.category || 'other',
    price: Number(data.price.toFixed(2)),
    stock: data.stock || 0,
    status: data.status || 'active',
    createdAt: new Date(),
    archivedAt: null
  };

  products.set(product.id, product);
  return product;
}

/**
 * Updates an existing product with partial data.
 * @param {string} id - Product UUID (v4)
 * @param {Object} patch - Fields to update (all optional)
 * @param {string} [patch.name] - Non-empty string
 * @param {string} [patch.sku] - Non-empty string; must remain unique if changed
 * @param {string} [patch.description] - String or empty
 * @param {string} [patch.category] - Must be one of: electronics, clothing, food, books, other
 * @param {number} [patch.price] - Positive number with up to 2 decimal places
 * @param {number} [patch.stock] - Non-negative integer
 * @param {string} [patch.status] - Must be one of: active, inactive, discontinued
 * @returns {Object|null} Updated product, or null if not found or archived
 * @throws {Error} If validation fails (invalid types, price <= 0, price > 2 decimals)
 * @throws {Error} If new SKU conflicts with existing product ("sku must be unique")
 * @note id and createdAt are immutable — cannot be overwritten
 * @note Archived products (archivedAt !== null) cannot be updated; returns null
 * @note SKU uniqueness checked against all products including archived
 */
function update(id, patch) {
  const product = products.get(id);
  if (!product || product.archivedAt !== null) {
    return null;
  }

  const errors = validateProduct(patch, true);
  if (errors.length > 0) {
    throw new Error(errors.join('; '));
  }

  if (patch.sku !== undefined && patch.sku !== product.sku) {
    const existing = findBySku(patch.sku);
    if (existing && existing.id !== id) {
      throw new Error('sku must be unique');
    }
  }

  const updated = {
    ...product,
    name: patch.name !== undefined ? patch.name.trim() : product.name,
    sku: patch.sku !== undefined ? patch.sku.trim() : product.sku,
    description: patch.description !== undefined ? (patch.description ? patch.description.trim() : '') : product.description,
    category: patch.category !== undefined ? patch.category : product.category,
    price: patch.price !== undefined ? Number(patch.price.toFixed(2)) : product.price,
    stock: patch.stock !== undefined ? patch.stock : product.stock,
    status: patch.status !== undefined ? patch.status : product.status,
    createdAt: product.createdAt
  };

  products.set(id, updated);
  return updated;
}

/**
 * Soft-archives a product by setting archivedAt timestamp.
 * @param {string} id - Product UUID (v4)
 * @returns {boolean} true if product was archived, false if not found or already archived
 * @throws Never throws
 * @note Does not remove the record — sets archivedAt to current timestamp
 * @note Archived products are excluded from findAll() and findById()
 * @note findBySku() still returns archived products
 */
function deleteProduct(id) {
  const product = products.get(id);
  if (!product || product.archivedAt !== null) {
    return false;
  }
  product.archivedAt = new Date();
  products.set(id, product);
  return true;
}

/**
 * Restores a previously archived product by clearing archivedAt.
 * @param {string} id - Product UUID (v4)
 * @returns {Object|null} Restored product with archivedAt: null, or null if not found or not archived
 * @throws Never throws
 * @note Only works on products with archivedAt !== null
 * @note Restored products reappear in findAll() and findById()
 */
function restore(id) {
  const product = products.get(id);
  if (!product || product.archivedAt === null) {
    return null;
  }
  product.archivedAt = null;
  products.set(id, product);
  return product;
}

/**
 * Clears all products from the in-memory store (testing utility).
 * @returns {void}
 * @throws Never throws
 * @note For test isolation only — not for production use
 */
function clear() {
  products.clear();
}

export const productModel = {
  findAll,
  findById,
  findBySku,
  create,
  update,
  delete: deleteProduct,
  restore,
  clear,
  products,
  VALID_CATEGORIES,
  VALID_STATUSES
};

//End Of Product
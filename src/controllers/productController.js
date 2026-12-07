import { productModel } from '../models/product.js';
import { catchAsync } from '../middleware/catchAsync.js';

function createResponse(success, data = null, error = null) {
  const response = { success };
  if (data !== null) response.data = data;
  if (error !== null) response.error = error;
  return response;
}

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

export const getProductById = catchAsync(async (req, res) => {
  const { id } = req.params;
  const product = productModel.findById(id);

  if (!product) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, product));
});

export const createProduct = catchAsync(async (req, res) => {
  const product = productModel.create(req.body);
  res.status(201).json(createResponse(true, product));
});

export const updateProduct = catchAsync(async (req, res) => {
  const { id } = req.params;
  const product = productModel.update(id, req.body);

  if (!product) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, product));
});

export const deleteProduct = catchAsync(async (req, res) => {
  const { id } = req.params;
  const deleted = productModel.delete(id);

  if (!deleted) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, { message: 'Product deleted successfully' }));
});

export const restoreProduct = catchAsync(async (req, res) => {
  const { id } = req.params;
  const product = productModel.restore(id);

  if (!product) {
    return res.status(404).json(createResponse(false, null, 'Product not found'));
  }

  res.json(createResponse(true, product));
});
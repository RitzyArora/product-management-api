import assert from 'assert';
import { productModel } from '../src/models/product.js';

let passCount = 0;
let failCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log('PASS:', name);
    passCount++;
  } catch (err) {
    console.error('FAIL:', name);
    console.error('  ', err.message);
    failCount++;
  }
}

function beforeEach() {
  productModel.clear();
}

function describe(name, fn) {
  console.log('\n' + name);
  fn();
}

// Run all tests
beforeEach();

describe('productModel.create()', () => {
  beforeEach();
  runTest('returns a product with all required fields including a uuid id', () => {
    const p = productModel.create({
      name: 'Test Product', sku: 'TP-001',
      category: 'electronics', price: 9.99, stock: 10
    });

    assert.ok(p.id, 'id exists');
    assert.match(p.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i, 'id is UUID v4');
    assert.strictEqual(p.name, 'Test Product');
    assert.strictEqual(p.sku, 'TP-001');
    assert.strictEqual(p.description, '');
    assert.strictEqual(p.category, 'electronics');
    assert.strictEqual(p.price, 9.99);
    assert.strictEqual(p.stock, 10);
    assert.strictEqual(p.status, 'active');
    assert.ok(p.createdAt instanceof Date, 'createdAt is a Date');
    assert.strictEqual(p.archivedAt, null, 'archivedAt is null by default');
  });

  beforeEach();
  runTest('sets status to "active" and archivedAt to null by default', () => {
    const p = productModel.create({
      name: 'Test', sku: 'T-001', price: 1.00, category: 'books'
    });
    assert.strictEqual(p.status, 'active');
    assert.strictEqual(p.archivedAt, null);
  });

  beforeEach();
  runTest('throws if name is missing', () => {
    assert.throws(
      () => productModel.create({ sku: 'T-001', price: 1.00 }),
      /name is required/
    );
  });

  beforeEach();
  runTest('throws if sku is missing', () => {
    assert.throws(
      () => productModel.create({ name: 'Test', price: 1.00 }),
      /sku is required/
    );
  });

  beforeEach();
  runTest('throws if price is zero or negative', () => {
    assert.throws(
      () => productModel.create({ name: 'Test', sku: 'T-001', price: 0 }),
      /price must be a positive number/
    );
    assert.throws(
      () => productModel.create({ name: 'Test', sku: 'T-002', price: -5 }),
      /price must be a positive number/
    );
  });

  beforeEach();
  runTest('accepts stock = 0 (out of stock is valid)', () => {
    const p = productModel.create({ name: 'Test', sku: 'OOS-001', price: 10, stock: 0 });
    assert.strictEqual(p.stock, 0);
  });

  beforeEach();
  runTest('throws if a product with the same sku already exists', () => {
    productModel.create({ name: 'Test 1', sku: 'DUPLICATE', price: 10.00 });
    assert.throws(
      () => productModel.create({ name: 'Test 2', sku: 'DUPLICATE', price: 20.00 }),
      /sku must be unique/
    );
  });
});

describe('productModel.findAll()', () => {
  beforeEach();
  runTest('returns all non-archived products', () => {
    productModel.create({ name: 'A', sku: 'A-001', price: 10 });
    productModel.create({ name: 'B', sku: 'B-001', price: 20 });
    productModel.create({ name: 'C', sku: 'C-001', price: 30 });

    const all = productModel.findAll({});
    assert.strictEqual(all.length, 3);
    assert.ok(all.every(p => p.archivedAt === null));
  });

  beforeEach();
  runTest('returns empty array when the store is empty', () => {
    const all = productModel.findAll({});
    assert.deepStrictEqual(all, []);
  });

  beforeEach();
  runTest('returns only products matching the category', () => {
    productModel.create({ name: 'Electronics 1', sku: 'E-001', price: 10, category: 'electronics' });
    productModel.create({ name: 'Clothing 1', sku: 'C-001', price: 20, category: 'clothing' });
    productModel.create({ name: 'Electronics 2', sku: 'E-002', price: 30, category: 'electronics' });

    const electronics = productModel.findAll({ category: 'electronics' });
    assert.strictEqual(electronics.length, 2);
    assert.ok(electronics.every(p => p.category === 'electronics'));
  });

  beforeEach();
  runTest('returns products with price within the range (inclusive)', () => {
    productModel.create({ name: 'Low', sku: 'L-001', price: 5 });
    productModel.create({ name: 'Mid', sku: 'M-001', price: 50 });
    productModel.create({ name: 'High', sku: 'H-001', price: 100 });

    const inRange = productModel.findAll({ minPrice: 10, maxPrice: 80 });
    assert.strictEqual(inRange.length, 1);
    assert.strictEqual(inRange[0].name, 'Mid');
  });

  beforeEach();
  runTest('returns only products with stock > 0 for inStock=true', () => {
    productModel.create({ name: 'In Stock', sku: 'IN-001', price: 10, stock: 5 });
    productModel.create({ name: 'Out of Stock', sku: 'OUT-001', price: 20, stock: 0 });

    const inStock = productModel.findAll({ inStock: 'true' });
    assert.strictEqual(inStock.length, 1);
    assert.strictEqual(inStock[0].sku, 'IN-001');
  });

  beforeEach();
  runTest('returns products whose name or description contains the search term', () => {
    productModel.create({ name: 'Wireless Mouse', sku: 'WM-001', price: 10, description: 'Bluetooth' });
    productModel.create({ name: 'Wired Keyboard', sku: 'WK-001', price: 20, description: 'USB' });
    productModel.create({ name: 'Monitor', sku: 'M-001', price: 300, description: 'Wireless display' });

    const results = productModel.findAll({ search: 'wireless' });
    assert.strictEqual(results.length, 2);
    const names = results.map(p => p.name).sort();
    assert.deepStrictEqual(names, ['Monitor', 'Wireless Mouse']);
  });
});

describe('productModel.findById()', () => {
  beforeEach();
  runTest('returns the correct product', () => {
    const created = productModel.create({ name: 'Test', sku: 'T-001', price: 10 });
    const found = productModel.findById(created.id);
    assert.strictEqual(found.id, created.id);
    assert.strictEqual(found.name, 'Test');
  });

  beforeEach();
  runTest('returns null for unknown id', () => {
    const found = productModel.findById('00000000-0000-4000-8000-000000000000');
    assert.strictEqual(found, null);
  });

  beforeEach();
  runTest('returns null for an archived product id', () => {
    const created = productModel.create({ name: 'Test', sku: 'T-001', price: 10 });
    productModel.delete(created.id);
    const found = productModel.findById(created.id);
    assert.strictEqual(found, null);
  });
});

describe('productModel.findBySku()', () => {
  beforeEach();
  runTest('returns the correct product', () => {
    productModel.create({ name: 'Test', sku: 'FIND-ME', price: 10 });
    const found = productModel.findBySku('FIND-ME');
    assert.ok(found);
    assert.strictEqual(found.sku, 'FIND-ME');
  });

  beforeEach();
  runTest('returns null for unknown sku', () => {
    const found = productModel.findBySku('UNKNOWN-SKU');
    assert.strictEqual(found, null);
  });
});

describe('productModel.update()', () => {
  beforeEach();
  runTest('updates only the provided fields', () => {
    const created = productModel.create({ name: 'Original', sku: 'ORIG', price: 10, stock: 5, category: 'electronics' });
    const updated = productModel.update(created.id, { price: 20, stock: 10 });

    assert.strictEqual(updated.price, 20);
    assert.strictEqual(updated.stock, 10);
    assert.strictEqual(updated.name, 'Original', 'name unchanged');
    assert.strictEqual(updated.sku, 'ORIG', 'sku unchanged');
    assert.strictEqual(updated.category, 'electronics', 'category unchanged');
    assert.strictEqual(updated.id, created.id, 'id unchanged');
    assert.strictEqual(updated.createdAt.getTime(), created.createdAt.getTime(), 'createdAt unchanged');
  });

  beforeEach();
  runTest('does not allow overwriting id or createdAt', () => {
    const created = productModel.create({ name: 'Test', sku: 'T-001', price: 10 });
    const newId = '00000000-0000-4000-8000-000000000000';
    const newDate = new Date('2020-01-01');

    const updated = productModel.update(created.id, { id: newId, createdAt: newDate });

    assert.strictEqual(updated.id, created.id, 'id preserved');
    assert.strictEqual(updated.createdAt.getTime(), created.createdAt.getTime(), 'createdAt preserved');
  });

  beforeEach();
  runTest('ignores unknown fields in patch', () => {
    const created = productModel.create({ name: 'Test', sku: 'T-001', price: 10, stock: 5 });
    const updated = productModel.update(created.id, { price: 20, unknownField: 'ignored', anotherUnknown: 123 });

    assert.strictEqual(updated.price, 20);
    assert.strictEqual(updated.stock, 5);
    assert.strictEqual(updated.unknownField, undefined);
    assert.strictEqual(updated.anotherUnknown, undefined);
  });

  beforeEach();
  runTest('returns null when updating an archived product', () => {
    const created = productModel.create({ name: 'Test', sku: 'T-001', price: 10 });
    productModel.delete(created.id);

    const updated = productModel.update(created.id, { price: 20 });
    assert.strictEqual(updated, null);
  });
});

describe('productModel.delete()', () => {
  beforeEach();
  runTest('sets archivedAt (soft archive, record is kept)', () => {
    const created = productModel.create({ name: 'Test', sku: 'T-001', price: 10 });
    const result = productModel.delete(created.id);

    assert.strictEqual(result, true);
    const stored = productModel.products.get(created.id);
    assert.ok(stored, 'record still exists in store');
    assert.ok(stored.archivedAt instanceof Date, 'archivedAt is a Date');
  });

  beforeEach();
  runTest('archived product excluded from findAll()', () => {
    const created = productModel.create({ name: 'Test', sku: 'T-001', price: 10 });
    productModel.delete(created.id);

    const all = productModel.findAll({});
    assert.strictEqual(all.length, 0);
  });
});

describe('productModel.restore()', () => {
  beforeEach();
  runTest('clears archivedAt', () => {
    const created = productModel.create({ name: 'Test', sku: 'T-001', price: 10 });
    productModel.delete(created.id);

    const restored = productModel.restore(created.id);
    assert.ok(restored);
    assert.strictEqual(restored.archivedAt, null);
  });

  beforeEach();
  runTest('restored product reappears in findAll()', () => {
    const created = productModel.create({ name: 'Test', sku: 'T-001', price: 10 });
    productModel.delete(created.id);
    productModel.restore(created.id);

    const all = productModel.findAll({});
    assert.strictEqual(all.length, 1);
    assert.strictEqual(all[0].id, created.id);
    assert.strictEqual(all[0].archivedAt, null);
  });

  beforeEach();
  runTest('returns null when restoring a never-archived product', () => {
    const created = productModel.create({ name: 'Test', sku: 'T-001', price: 10 });

    const restored = productModel.restore(created.id);
    assert.strictEqual(restored, null);
  });
});

console.log('\n--- Results ---');
console.log('Passed:', passCount);
console.log('Failed:', failCount);
if (failCount > 0) {
  process.exit(1);
}
console.log('All tests passed!');
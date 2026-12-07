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
    console.error(err.message);
    failCount++;
  }
}

runTest('archives the product (sets archivedAt)', () => {
  productModel.clear();
  const p = productModel.create({
    name: 'Test Product', sku: 'TP-001',
    category: 'other', price: 9.99, stock: 10
  });

  productModel.delete(p.id);

  const archived = productModel.findById(p.id);
  assert.strictEqual(archived, null, 'archived product not returned by findById');

  // Use internal access to verify archivedAt is set
  const stored = productModel.products.get(p.id);
  assert.ok(stored, 'product still exists in store');
  assert.ok(stored.archivedAt !== null, 'archivedAt is set');
  assert.ok(stored.archivedAt instanceof Date, 'archivedAt is a Date');
});

runTest('excludes archived products from findAll', () => {
  productModel.clear();
  const p = productModel.create({
    name: 'Test Product 2', sku: 'TP-002',
    category: 'other', price: 19.99, stock: 5
  });

  productModel.delete(p.id);

  const all = productModel.findAll({});
  assert.strictEqual(all.length, 0, 'archived products excluded from findAll');
});

runTest('restore() sets archivedAt back to null', () => {
  productModel.clear();
  const p = productModel.create({
    name: 'Test Product 3', sku: 'TP-003',
    category: 'other', price: 29.99, stock: 3
  });

  productModel.delete(p.id);
  const restored = productModel.restore(p.id);

  assert.ok(restored, 'restore returns the product');
  assert.strictEqual(restored.archivedAt, null, 'archivedAt is null after restore');

  const all = productModel.findAll({});
  assert.strictEqual(all.length, 1, 'restored product appears in findAll');
  assert.strictEqual(all[0].id, p.id);
  assert.strictEqual(all[0].archivedAt, null);
});

console.log('\n--- Results ---');
console.log('Passed:', passCount);
console.log('Failed:', failCount);
if (failCount > 0) {
  process.exit(1);
}
console.log('All tests passed!');
import assert from 'assert';
import supertest from 'supertest';
import { createApp } from '../src/app.js';
import { productModel } from '../src/models/product.js';

let app;
let request;

function resetStore() {
  productModel.clear();
  app = createApp();
  request = supertest(app);

  // Seed two products with different categories, prices, and stock levels
  const p1 = productModel.create({
    name: 'Wireless Headphones',
    sku: 'WH-001',
    description: 'Bluetooth wireless headphones with noise cancellation',
    category: 'electronics',
    price: 149.99,
    stock: 25
  });

  const p2 = productModel.create({
    name: 'Cotton T-Shirt',
    sku: 'CT-001',
    description: '100% organic cotton t-shirt',
    category: 'clothing',
    price: 19.99,
    stock: 0
  });

  return { p1, p2 };
}

let passCount = 0;
let failCount = 0;

async function runAsyncTest(name, fn) {
  try {
    await fn();
    console.log('PASS:', name);
    passCount++;
  } catch (err) {
    console.error('FAIL:', name);
    console.error('  ', err.message);
    failCount++;
  }
}

async function runTests() {
  console.log('Starting integration tests...\n');

  // GET /products
  console.log('\nGET /products');
  await runAsyncTest('returns 200 and an array', async () => {
    const { p1, p2 } = resetStore();
    const res = await request.get('/products').expect(200);
    assert.strictEqual(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.strictEqual(res.body.data.length, 2);
  });

  await runAsyncTest('returns only non-archived products', async () => {
    const { p1, p2 } = resetStore();
    productModel.delete(p1.id);

    const res = await request.get('/products').expect(200);
    assert.strictEqual(res.body.data.length, 1);
    assert.strictEqual(res.body.data[0].id, p2.id);
  });

  await runAsyncTest('?category=electronics returns only matching products', async () => {
    resetStore();
    const res = await request.get('/products?category=electronics').expect(200);
    assert.strictEqual(res.body.data.length, 1);
    assert.strictEqual(res.body.data[0].category, 'electronics');
    assert.strictEqual(res.body.data[0].sku, 'WH-001');
  });

  await runAsyncTest('?minPrice and ?maxPrice filter correctly', async () => {
    resetStore();
    const res = await request.get('/products?minPrice=20&maxPrice=200').expect(200);
    assert.strictEqual(res.body.data.length, 1);
    assert.strictEqual(res.body.data[0].sku, 'WH-001');
    assert.ok(res.body.data[0].price >= 20 && res.body.data[0].price <= 200);
  });

  await runAsyncTest('?inStock=true returns products with stock > 0', async () => {
    resetStore();
    const res = await request.get('/products?inStock=true').expect(200);
    assert.strictEqual(res.body.data.length, 1);
    assert.strictEqual(res.body.data[0].sku, 'WH-001');
    assert.ok(res.body.data[0].stock > 0);
  });

  await runAsyncTest('?search=<term> matches on name and description', async () => {
    resetStore();
    const res = await request.get('/products?search=wireless').expect(200);
    assert.strictEqual(res.body.data.length, 1);
    assert.strictEqual(res.body.data[0].sku, 'WH-001');
  });

  // GET /products/:id
  console.log('\nGET /products/:id');
  await runAsyncTest('returns 200 with the correct product', async () => {
    const { p1 } = resetStore();
    const res = await request.get(`/products/${p1.id}`).expect(200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.id, p1.id);
    assert.strictEqual(res.body.data.sku, 'WH-001');
  });

  await runAsyncTest('returns 404 for an unknown id', async () => {
    resetStore();
    const res = await request.get('/products/00000000-0000-4000-8000-000000000000').expect(404);
    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('not found'));
  });

  await runAsyncTest('returns 404 for an archived product id', async () => {
    const { p1 } = resetStore();
    productModel.delete(p1.id);

    const res = await request.get(`/products/${p1.id}`).expect(404);
    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('not found'));
  });

  // Edge case: GET /products?minPrice=abc (non-numeric) - expect 422 or graceful ignore
  await runAsyncTest('handles non-numeric minPrice gracefully (400)', async () => {
    resetStore();
    const res = await request.get('/products?minPrice=abc').expect(400);
    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('minPrice'));
  });

  // Edge case: GET /products?category=unknown - expect 422 (not in enum)
  await runAsyncTest('returns 400 for invalid category enum', async () => {
    resetStore();
    const res = await request.get('/products?category=unknown').expect(400);
    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('category'));
  });

  // POST /products
  console.log('\nPOST /products');
  await runAsyncTest('returns 201 with the created product including id and createdAt', async () => {
    resetStore();
    const res = await request
      .post('/products')
      .send({
        name: 'New Product',
        sku: 'NP-001',
        description: 'A new product',
        category: 'books',
        price: 29.99,
        stock: 10
      })
      .expect(201);

    assert.strictEqual(res.body.success, true);
    assert.ok(res.body.data.id);
    assert.ok(res.body.data.createdAt);
    assert.strictEqual(res.body.data.name, 'New Product');
    assert.strictEqual(res.body.data.sku, 'NP-001');
    assert.strictEqual(res.body.data.status, 'active');
    assert.strictEqual(res.body.data.archivedAt, null);
  });

  await runAsyncTest('returns 400 when name is missing', async () => {
    resetStore();
    const res = await request
      .post('/products')
      .send({ sku: 'NP-001', price: 10 })
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('name'));
  });

  await runAsyncTest('returns 400 when sku format is invalid', async () => {
    resetStore();
    const res = await request
      .post('/products')
      .send({ name: 'Test', sku: '', price: 10 })
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('sku'));
  });

  await runAsyncTest('returns 400 when price is negative', async () => {
    resetStore();
    const res = await request
      .post('/products')
      .send({ name: 'Test', sku: 'NP-001', price: -5 })
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('price'));
  });

  await runAsyncTest('returns 409 when sku already exists', async () => {
    resetStore();
    await request.post('/products').send({ name: 'Test', sku: 'DUPLICATE', price: 10 }).expect(201);
    const res = await request.post('/products').send({ name: 'Test 2', sku: 'DUPLICATE', price: 20 }).expect(409);

    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('unique'));
  });

  // Edge case: POST /products with price = 0 (must be rejected)
  await runAsyncTest('returns 400 when price = 0', async () => {
    resetStore();
    const res = await request
      .post('/products')
      .send({ name: 'Test', sku: 'ZERO-PRICE', price: 0 })
      .expect(400);

    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('price'));
  });

  // Edge case: POST /products with stock = 0 (must be accepted)
  await runAsyncTest('accepts stock = 0 (out of stock is valid)', async () => {
    resetStore();
    const res = await request
      .post('/products')
      .send({ name: 'Out of Stock', sku: 'OOS-001', price: 10, stock: 0 })
      .expect(201);

    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.stock, 0);
  });

  // Edge case: Two concurrent POSTs with same SKU - only one must succeed
  await runAsyncTest('two concurrent POSTs with same SKU - only one succeeds', async () => {
    resetStore();
    const payload = { name: 'Concurrent', sku: 'CONCURRENT-001', price: 25.00 };

    const [res1, res2] = await Promise.all([
      request.post('/products').send(payload),
      request.post('/products').send(payload)
    ]);

    const successCount = [res1, res2].filter(r => r.status === 201).length;
    const conflictCount = [res1, res2].filter(r => r.status === 409).length;
    assert.strictEqual(successCount, 1, 'exactly one request should succeed');
    assert.strictEqual(conflictCount, 1, 'exactly one request should conflict');
  });

  // PATCH /products/:id
  console.log('\nPATCH /products/:id');
  await runAsyncTest('returns 200 with only the patched fields changed', async () => {
    const { p1 } = resetStore();
    const original = productModel.findById(p1.id);

    const res = await request
      .patch(`/products/${p1.id}`)
      .send({ price: 199.99, stock: 50 })
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.price, 199.99);
    assert.strictEqual(res.body.data.stock, 50);
    assert.strictEqual(res.body.data.name, original.name);
    assert.strictEqual(res.body.data.sku, original.sku);
    assert.strictEqual(res.body.data.category, original.category);
  });

  await runAsyncTest('returns 404 for an unknown id', async () => {
    resetStore();
    const res = await request
      .patch('/products/00000000-0000-4000-8000-000000000000')
      .send({ price: 10 })
      .expect(404);

    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('not found'));
  });

  await runAsyncTest('returns 400 when the body is empty', async () => {
    const { p1 } = resetStore();

    const res = await request
      .patch(`/products/${p1.id}`)
      .send({})
      .expect(400);

    assert.strictEqual(res.body.success, false);
  });

  await runAsyncTest('does not allow updating sku or id', async () => {
    const { p1 } = resetStore();

    const res = await request
      .patch(`/products/${p1.id}`)
      .send({ sku: 'NEW-SKU', id: '00000000-0000-4000-8000-000000000000' })
      .expect(200);

    // sku and id should remain unchanged
    assert.strictEqual(res.body.data.sku, 'WH-001');
    assert.strictEqual(res.body.data.id, p1.id);
  });

  // Edge case: PATCH with unknown fields - confirm they are stripped
  await runAsyncTest('strips unknown fields from patch body', async () => {
    const { p1 } = resetStore();

    const res = await request
      .patch(`/products/${p1.id}`)
      .send({ price: 199.99, unknownField: 'should-be-ignored', anotherUnknown: 123 })
      .expect(200);

    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.price, 199.99);
    assert.strictEqual(res.body.data.unknownField, undefined);
    assert.strictEqual(res.body.data.anotherUnknown, undefined);
  });

  // Edge case: PATCH on an archived product - expect 404
  await runAsyncTest('returns 404 when patching an archived product', async () => {
    const { p1 } = resetStore();
    productModel.delete(p1.id);

    const res = await request
      .patch(`/products/${p1.id}`)
      .send({ price: 50 })
      .expect(404);

    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('not found'));
  });

  // DELETE /products/:id
  console.log('\nDELETE /products/:id');
  await runAsyncTest('returns 200', async () => {
    const { p1 } = resetStore();

    const res = await request.delete(`/products/${p1.id}`).expect(200);
    assert.strictEqual(res.body.success, true);
  });

  await runAsyncTest('subsequent GET /products/:id returns 404', async () => {
    const { p1 } = resetStore();

    await request.delete(`/products/${p1.id}`).expect(200);
    const res = await request.get(`/products/${p1.id}`).expect(404);

    assert.strictEqual(res.body.success, false);
  });

  // DELETE /products/:id/restore
  console.log('\nDELETE /products/:id/restore');
  await runAsyncTest('returns 200 and product reappears in GET /products', async () => {
    const { p1, p2 } = resetStore();

    await request.delete(`/products/${p1.id}`).expect(200);
    const restoreRes = await request.delete(`/products/${p1.id}/restore`).expect(200);

    assert.strictEqual(restoreRes.body.success, true);
    assert.strictEqual(restoreRes.body.data.archivedAt, null);
    assert.strictEqual(restoreRes.body.data.id, p1.id);

    // Verify it reappears in GET /products
    const getRes = await request.get('/products').expect(200);
    assert.strictEqual(getRes.body.data.length, 2);
    const restored = getRes.body.data.find(p => p.id === p1.id);
    assert.ok(restored);
    assert.strictEqual(restored.archivedAt, null);
  });

  // Edge case: Restore a product that was never archived - expect 404
  await runAsyncTest('returns 404 when restoring a never-archived product', async () => {
    const { p1 } = resetStore();

    const res = await request.delete(`/products/${p1.id}/restore`).expect(404);
    assert.strictEqual(res.body.success, false);
    assert.ok(res.body.error.includes('not found'));
  });

  console.log('\n--- Results ---');
  console.log('Passed:', passCount);
  console.log('Failed:', failCount);
  if (failCount > 0) {
    process.exit(1);
  }
  console.log('All integration tests passed!');
}

runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
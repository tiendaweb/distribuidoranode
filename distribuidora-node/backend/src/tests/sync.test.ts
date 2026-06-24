import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { connectDb, disconnectDb } from '../db/mongoose';
import { ProductRepository } from '../repositories/productRepository';
import { ProductModel } from '../models';
import { DEFAULT_PRODUCTS } from '../seeders/defaultData';

describe('Additive sync - products never deleted by replaceAll', () => {
  const repo = new ProductRepository();

  before(async () => {
    await connectDb();
    await ProductModel.deleteMany({});
    for (const p of DEFAULT_PRODUCTS.slice(0, 3)) {
      await repo.upsert(p);
    }
  });

  after(async () => {
    await ProductModel.deleteMany({});
    await disconnectDb();
  });

  it('replaceAll([]) keeps same count', async () => {
    const before = (await repo.all()).length;
    await repo.replaceAll([]);
    const after = (await repo.all()).length;
    assert.strictEqual(after, before);
  });

  it('replaceAll with partial data does not reduce count', async () => {
    const before = (await repo.all()).length;
    const one = DEFAULT_PRODUCTS[0];
    await repo.replaceAll([{ ...one, name: 'Updated Name' }]);
    const after = (await repo.all()).length;
    assert.strictEqual(after, before);
    const updated = await repo.find(one.id);
    assert.strictEqual(updated?.name, 'Updated Name');
  });

  it('delete removes exactly one', async () => {
    const before = (await repo.all()).length;
    await repo.delete(DEFAULT_PRODUCTS[0].id);
    const after = (await repo.all()).length;
    assert.strictEqual(after, before - 1);
  });
});

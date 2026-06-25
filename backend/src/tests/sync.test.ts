import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { connectDb, disconnectDb } from '../db/mongoose';
import { ProductRepository } from '../repositories/productRepository';
import { OrderRepository } from '../repositories/orderRepository';
import { InvoiceRepository } from '../repositories/invoiceRepository';
import { ClientRepository } from '../repositories/clientRepository';
import { ProductModel, OrderModel, OrderTombstoneModel, InvoiceModel, InvoiceTombstoneModel, ClientModel } from '../models';
import { DEFAULT_PRODUCTS } from '../seeders/defaultData';
import type { Order, Invoice, Client } from '@distribuidora/shared';

// ─── helpers ──────────────────────────────────────────────────────────────────

function makeOrder(id: string): Order {
  return {
    id,
    orderNumber: `ord-${id}`,
    date: new Date().toISOString(),
    client: 'Test Client',
    status: 'pending',
    source: 'pos',
    total: 100,
    items: [],
  };
}

function makeInvoice(id: string): Invoice {
  return {
    id,
    invoiceNumber: `inv-${id}`,
    date: new Date().toISOString(),
    orderId: id,
    client: 'Test Client',
    type: 'B',
    items: [],
    subtotal: 100,
    iva: 21,
    total: 121,
  };
}

function makeClient(id: string, name: string): Client {
  return {
    id,
    name,
    address: `Calle ${id}`,
    phone: '',
    email: '',
    cuit: '',
    tax: 'Consumidor Final',
    notes: '',
  };
}

// ─── Products (additive sync) ─────────────────────────────────────────────────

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
    const countBefore = (await repo.all()).length;
    await repo.replaceAll([]);
    const countAfter = (await repo.all()).length;
    assert.strictEqual(countAfter, countBefore);
  });

  it('replaceAll with partial data does not reduce count', async () => {
    const countBefore = (await repo.all()).length;
    const one = DEFAULT_PRODUCTS[0];
    await repo.replaceAll([{ ...one, name: 'Updated Name' }]);
    const countAfter = (await repo.all()).length;
    assert.strictEqual(countAfter, countBefore);
    const updated = await repo.find(one.id);
    assert.strictEqual(updated?.name, 'Updated Name');
  });

  it('delete removes exactly one', async () => {
    const countBefore = (await repo.all()).length;
    await repo.delete(DEFAULT_PRODUCTS[0].id);
    const countAfter = (await repo.all()).length;
    assert.strictEqual(countAfter, countBefore - 1);
  });

  it('merge-aware: empty string does not overwrite existing name', async () => {
    const p = DEFAULT_PRODUCTS[1];
    await repo.upsert({ ...p, name: 'Nombre original' });
    await repo.upsert({ ...p, name: '' }); // empty should NOT overwrite
    const updated = await repo.find(p.id);
    assert.strictEqual(updated?.name, 'Nombre original');
  });
});

// ─── Orders (tombstone sync) ──────────────────────────────────────────────────

describe('Tombstone sync - deleted orders cannot be resurrected', () => {
  const repo = new OrderRepository();
  const ORDER_ID = 'test-order-tombstone-001';

  before(async () => {
    await connectDb();
    await OrderModel.deleteMany({});
    await OrderTombstoneModel.deleteMany({});
  });

  after(async () => {
    await OrderModel.deleteMany({});
    await OrderTombstoneModel.deleteMany({});
    await disconnectDb();
  });

  it('upsert creates a new order', async () => {
    const saved = await repo.upsert(makeOrder(ORDER_ID));
    assert.strictEqual(saved.id, ORDER_ID);
    const found = await repo.find(ORDER_ID);
    assert.ok(found);
  });

  it('delete removes order and creates tombstone', async () => {
    const countBefore = (await repo.all()).length;
    await repo.delete(ORDER_ID);
    const countAfter = (await repo.all()).length;
    assert.strictEqual(countAfter, countBefore - 1);

    const tombstone = await OrderTombstoneModel.findOne({ entityId: ORDER_ID });
    assert.ok(tombstone, 'Tombstone should exist after deletion');
  });

  it('replaceAll cannot resurrect tombstoned order', async () => {
    const countBefore = (await repo.all()).length;
    await repo.replaceAll([makeOrder(ORDER_ID)]);
    const countAfter = (await repo.all()).length;
    assert.strictEqual(countAfter, countBefore, 'Tombstoned order should not be re-created');

    const found = await repo.find(ORDER_ID);
    assert.strictEqual(found, null, 'Tombstoned order should not be findable');
  });
});

// ─── Invoices (tombstone sync) ────────────────────────────────────────────────

describe('Tombstone sync - deleted invoices cannot be resurrected', () => {
  const repo = new InvoiceRepository();
  const INVOICE_ID = 'test-invoice-tombstone-001';

  before(async () => {
    await connectDb();
    await InvoiceModel.deleteMany({});
    await InvoiceTombstoneModel.deleteMany({});
  });

  after(async () => {
    await InvoiceModel.deleteMany({});
    await InvoiceTombstoneModel.deleteMany({});
    await disconnectDb();
  });

  it('upsert creates a new invoice', async () => {
    const saved = await repo.upsert(makeInvoice(INVOICE_ID));
    assert.strictEqual(saved.id, INVOICE_ID);
  });

  it('delete removes invoice and creates tombstone', async () => {
    const countBefore = (await repo.all()).length;
    await repo.delete(INVOICE_ID);
    const countAfter = (await repo.all()).length;
    assert.strictEqual(countAfter, countBefore - 1);

    const tombstone = await InvoiceTombstoneModel.findOne({ entityId: INVOICE_ID });
    assert.ok(tombstone, 'Tombstone should exist after invoice deletion');
  });

  it('replaceAll cannot resurrect tombstoned invoice', async () => {
    const countBefore = (await repo.all()).length;
    await repo.replaceAll([makeInvoice(INVOICE_ID)]);
    const countAfter = (await repo.all()).length;
    assert.strictEqual(countAfter, countBefore, 'Tombstoned invoice should not be re-created');
  });
});

// ─── Clients (merge-aware) ────────────────────────────────────────────────────

describe('Merge-aware sync - clients empty strings do not overwrite existing data', () => {
  const repo = new ClientRepository();
  const CLIENT_ID = 'c-test-merge-001';

  before(async () => {
    await connectDb();
    await ClientModel.deleteMany({});
  });

  after(async () => {
    await ClientModel.deleteMany({});
    await disconnectDb();
  });

  it('upsert creates client with full data', async () => {
    const saved = await repo.upsert(makeClient(CLIENT_ID, 'Juan Pérez'));
    assert.strictEqual(saved.name, 'Juan Pérez');
    assert.strictEqual(saved.address, `Calle ${CLIENT_ID}`);
  });

  it('replaceAll with empty name does not overwrite existing name', async () => {
    await repo.replaceAll([{ ...makeClient(CLIENT_ID, 'Juan Pérez'), name: '' }]);
    const updated = await repo.find(CLIENT_ID);
    assert.strictEqual(updated?.name, 'Juan Pérez', 'Empty name should not overwrite existing');
  });

  it('replaceAll with empty address does not overwrite existing address', async () => {
    await repo.replaceAll([{ ...makeClient(CLIENT_ID, 'Juan Pérez'), address: '' }]);
    const updated = await repo.find(CLIENT_ID);
    assert.strictEqual(updated?.address, `Calle ${CLIENT_ID}`, 'Empty address should not overwrite existing');
  });

  it('replaceAll with new non-empty name DOES update', async () => {
    await repo.replaceAll([{ ...makeClient(CLIENT_ID, 'Juan Pérez'), name: 'Nuevo Nombre' }]);
    const updated = await repo.find(CLIENT_ID);
    assert.strictEqual(updated?.name, 'Nuevo Nombre', 'Non-empty name should update existing');
  });

  it('replaceAll([]) does not delete existing clients', async () => {
    const countBefore = (await repo.all()).length;
    await repo.replaceAll([]);
    const countAfter = (await repo.all()).length;
    assert.strictEqual(countAfter, countBefore);
  });

  it('delete removes exactly one client', async () => {
    await repo.upsert(makeClient('c-extra-1', 'Extra 1'));
    const countBefore = (await repo.all()).length;
    await repo.delete(CLIENT_ID);
    const countAfter = (await repo.all()).length;
    assert.strictEqual(countAfter, countBefore - 1);
  });
});

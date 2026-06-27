/**
 * Importa la base de datos SQLite de la versión PHP a MongoDB.
 * Uso: node dist/scripts/migrate-sqlite.js <ruta-al-archivo.sqlite>
 *      tsx src/scripts/migrate-sqlite.ts <ruta-al-archivo.sqlite>
 */

import path from 'path';
import { connectDb } from '../db/mongoose';
import {
  ProductModel,
  ClientModel,
  OrderModel,
  InvoiceModel,
  PriceListModel,
  SlideModel,
  OrderTombstoneModel,
  InvoiceTombstoneModel,
  CounterModel,
} from '../models';

const sqlitePath = process.argv[2];
if (!sqlitePath) {
  console.error('Usage: tsx src/scripts/migrate-sqlite.ts <path-to-database.sqlite>');
  process.exit(1);
}

async function importSqlite() {
  // Dynamic import - better-sqlite3 may not be installed
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let Database: new (path: string, opts?: object) => any;
  try {
    // @ts-expect-error - optional runtime dependency
    const mod = await import('better-sqlite3');
    Database = mod.default;
  } catch {
    console.error('Error: better-sqlite3 no está instalado. Ejecuta: npm install better-sqlite3 --save-dev');
    process.exit(1);
  }

  const db = new Database(path.resolve(sqlitePath), { readonly: true });

  await connectDb();

  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
  const tableNames = tables.map((t) => t.name);
  console.log('Tablas encontradas en SQLite:', tableNames.join(', '));

  let imported = { products: 0, clients: 0, orders: 0, invoices: 0, price_lists: 0, slides: 0 };

  // === PRODUCTS ===
  if (tableNames.includes('products')) {
    const rows = db.prepare('SELECT * FROM products').all() as Record<string, unknown>[];
    for (const row of rows) {
      const data = parseJsonPayload(row);
      const id = String(data.id ?? row.id ?? row.uuid ?? '');
      if (!id) continue;
      await ProductModel.findOneAndUpdate(
        { entityId: id },
        { entityId: id, data },
        { upsert: true, new: true }
      );
      imported.products++;
    }
    console.log(`✓ Productos importados: ${imported.products}`);
  }

  // === CLIENTS ===
  if (tableNames.includes('clients') || tableNames.includes('customers')) {
    const table = tableNames.includes('clients') ? 'clients' : 'customers';
    const rows = db.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
    for (const row of rows) {
      const data = parseJsonPayload(row);
      const id = String(data.id ?? row.id ?? row.uuid ?? '');
      if (!id) continue;
      await ClientModel.findOneAndUpdate(
        { entityId: id },
        { entityId: id, data },
        { upsert: true, new: true }
      );
      imported.clients++;
    }
    console.log(`✓ Clientes importados: ${imported.clients}`);
  }

  // === PRICE LISTS ===
  if (tableNames.includes('price_lists') || tableNames.includes('pricelists')) {
    const table = tableNames.includes('price_lists') ? 'price_lists' : 'pricelists';
    const rows = db.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
    let maxId = 0;
    for (const row of rows) {
      const data = parseJsonPayload(row);
      const id = Number(data.id ?? row.id ?? 0);
      if (!id) continue;
      if (id > maxId) maxId = id;
      await PriceListModel.findOneAndUpdate(
        { entityId: id },
        { entityId: id, data: { ...data, id } },
        { upsert: true, new: true }
      );
      imported.price_lists++;
    }
    if (maxId) await CounterModel.findOneAndUpdate({ name: 'priceList' }, { value: maxId }, { upsert: true });
    console.log(`✓ Listas de precios importadas: ${imported.price_lists}`);
  }

  // === SLIDES ===
  if (tableNames.includes('slides')) {
    const rows = db.prepare('SELECT * FROM slides').all() as Record<string, unknown>[];
    let maxId = 0;
    for (const row of rows) {
      const data = parseJsonPayload(row);
      const id = Number(data.id ?? row.id ?? 0);
      if (!id) continue;
      if (id > maxId) maxId = id;
      await SlideModel.findOneAndUpdate(
        { entityId: id },
        { entityId: id, data: { ...data, id } },
        { upsert: true, new: true }
      );
      imported.slides++;
    }
    if (maxId) await CounterModel.findOneAndUpdate({ name: 'slide' }, { value: maxId }, { upsert: true });
    console.log(`✓ Slides importados: ${imported.slides}`);
  }

  // === ORDERS ===
  if (tableNames.includes('orders')) {
    let tombstoneIds = new Set<string>();
    try {
      const tombstones = db.prepare('SELECT entity_id FROM order_tombstones').all() as { entity_id: string }[];
      tombstoneIds = new Set(tombstones.map((t) => t.entity_id));
    } catch { /* table may not exist */ }
    const rows = db.prepare('SELECT * FROM orders').all() as Record<string, unknown>[];
    for (const row of rows) {
      const data = parseJsonPayload(row);
      const id = String(data.id ?? row.id ?? row.uuid ?? '');
      if (!id) continue;
      if (tombstoneIds.has(id)) {
        await OrderTombstoneModel.findOneAndUpdate({ entityId: id }, { entityId: id }, { upsert: true });
        continue;
      }
      await OrderModel.findOneAndUpdate(
        { entityId: id },
        { entityId: id, data },
        { upsert: true, new: true }
      );
      imported.orders++;
    }
    console.log(`✓ Pedidos importados: ${imported.orders}`);
  }

  // === INVOICES ===
  if (tableNames.includes('invoices')) {
    let tombstoneIds = new Set<string>();
    try {
      const tombstones = db.prepare('SELECT entity_id FROM invoice_tombstones').all() as { entity_id: string }[];
      tombstoneIds = new Set(tombstones.map((t) => t.entity_id));
    } catch { /* table may not exist */ }
    const rows = db.prepare('SELECT * FROM invoices').all() as Record<string, unknown>[];
    for (const row of rows) {
      const data = parseJsonPayload(row);
      const id = String(data.id ?? row.id ?? row.uuid ?? '');
      if (!id) continue;
      if (tombstoneIds.has(id)) {
        await InvoiceTombstoneModel.findOneAndUpdate({ entityId: id }, { entityId: id }, { upsert: true });
        continue;
      }
      await InvoiceModel.findOneAndUpdate(
        { entityId: id },
        { entityId: id, data },
        { upsert: true, new: true }
      );
      imported.invoices++;
    }
    console.log(`✓ Facturas importadas: ${imported.invoices}`);
  }

  db.close();

  console.log('\n=== RESUMEN ===');
  console.log(`Productos: ${imported.products}`);
  console.log(`Clientes: ${imported.clients}`);
  console.log(`Pedidos: ${imported.orders}`);
  console.log(`Facturas: ${imported.invoices}`);
  console.log(`Listas de precios: ${imported.price_lists}`);
  console.log(`Slides: ${imported.slides}`);
  console.log('\nMigración completada. Sin borrado de datos existentes.');

  process.exit(0);
}

function parseJsonPayload(row: Record<string, unknown>): Record<string, unknown> {
  // PHP stored data in a 'payload' JSON column OR as flat columns
  if (row.payload && typeof row.payload === 'string') {
    try { return JSON.parse(row.payload); } catch { /* ignore */ }
  }
  if (row.data && typeof row.data === 'string') {
    try { return JSON.parse(row.data); } catch { /* ignore */ }
  }
  return row;
}


importSqlite().catch((e) => {
  console.error('Error durante la migración:', e);
  process.exit(1);
});

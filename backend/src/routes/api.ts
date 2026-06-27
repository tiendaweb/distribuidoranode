import { Router, Response } from 'express';
import { ProductRepository } from '../repositories/productRepository';
import { ClientRepository } from '../repositories/clientRepository';
import { OrderRepository } from '../repositories/orderRepository';
import { InvoiceRepository } from '../repositories/invoiceRepository';
import { SlideRepository } from '../repositories/slideRepository';
import { ImageRepository } from '../repositories/imageRepository';
import { PriceListRepository } from '../repositories/priceListRepository';
import { ChangeLogRepository } from '../repositories/changeLogRepository';
import { AfipConfigRepository } from '../repositories/afipConfigRepository';
import { AfipService } from '../services/afipService';
import { AuthRequest, requireAdmin, login, setAuthCookie, clearAuthCookie } from '../middleware/auth';
import { upload } from '../middleware/upload';
import { defaults, isInstalled, runInstall } from '../seeders';
import { config } from '../config';
import fs from 'fs';
import path from 'path';
import type { Product, Client, Order, Invoice, Slide, PriceList, ChangeLogEntry } from '@distribuidora/shared';

const productRepo = new ProductRepository();
const clientRepo = new ClientRepository();
const orderRepo = new OrderRepository();
const invoiceRepo = new InvoiceRepository();
const slideRepo = new SlideRepository();
const imageRepo = new ImageRepository();
const priceListRepo = new PriceListRepository();
const changeLogRepo = new ChangeLogRepository();
const afipConfigRepo = new AfipConfigRepository();
const afipService = new AfipService();

export const apiRouter = Router();

function isArrayPayload(body: unknown): body is unknown[] {
  return Array.isArray(body);
}

apiRouter.get('/install/status', async (_req, res) => {
  res.json({ installed: await isInstalled() });
});

apiRouter.post('/install', async (_req, res) => {
  const result = await runInstall(false);
  if (!result.ok) {
    res.status(422).json({ error: result.message });
    return;
  }
  res.json({ ok: true, message: result.message });
});

apiRouter.get('/defaults', (_req, res) => {
  res.json(defaults());
});

apiRouter.get('/bootstrap', async (_req, res) => {
  const [products, clients, orders, invoices, slides, images, price_lists, change_log] = await Promise.all([
    productRepo.all(),
    clientRepo.all(),
    orderRepo.all(),
    invoiceRepo.all(),
    slideRepo.all(),
    imageRepo.all(),
    priceListRepo.all(),
    changeLogRepo.all(),
  ]);
  res.json({ products, clients, orders, invoices, slides, images, price_lists, change_log });
});

apiRouter.put('/state', async (req: AuthRequest, res: Response) => {
  const payload = req.body as Record<string, unknown>;
  const isAdmin = !!req.user;

  if (isAdmin) {
    if ('products' in payload && Array.isArray(payload.products)) {
      await productRepo.replaceAll(payload.products as Product[]);
    }
    if ('clients' in payload && Array.isArray(payload.clients)) {
      await clientRepo.replaceAll(payload.clients as Client[]);
    }
    if ('slides' in payload && Array.isArray(payload.slides)) {
      await slideRepo.replaceAll(payload.slides as Slide[]);
    }
    if ('price_lists' in payload && Array.isArray(payload.price_lists)) {
      await priceListRepo.replaceAll(payload.price_lists as PriceList[]);
    }
    if ('change_log' in payload && Array.isArray(payload.change_log) && (payload.change_log as unknown[]).length) {
      await changeLogRepo.replaceAll(payload.change_log as ChangeLogEntry[]);
    }
  }

  if ('orders' in payload && Array.isArray(payload.orders)) {
    await orderRepo.replaceAll(payload.orders as Order[]);
  }
  if ('invoices' in payload && Array.isArray(payload.invoices)) {
    await invoiceRepo.replaceAll(payload.invoices as Invoice[]);
  }

  res.json({ ok: true });
});

apiRouter.post('/auth/login', async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  const result = await login(String(email ?? ''), String(password ?? ''));
  if (!result) {
    res.status(401).json({ error: 'Credenciales inválidas' });
    return;
  }
  setAuthCookie(res, result.token);
  res.json({ user: result.user });
});

apiRouter.post('/auth/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

apiRouter.get('/auth/me', (req: AuthRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'No autorizado' });
    return;
  }
  res.json({ user: req.user });
});

// Slides DELETE with body
apiRouter.delete('/slides', requireAdmin, async (req, res) => {
  const id = Number((req.body as { id?: number }).id ?? 0);
  if (id <= 0) {
    res.status(422).json({ error: 'ID inválido' });
    return;
  }
  await slideRepo.delete(id);
  res.json({ ok: true });
});

// Image upload
apiRouter.post('/images/upload', requireAdmin, upload.single('file'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No se proporcionó archivo' });
    return;
  }
  const saved = await imageRepo.save({
    filename: req.file.filename,
    url: `/uploads/images/${req.file.filename}`,
    original_name: req.file.originalname,
    size: req.file.size,
    mime_type: req.file.mimetype,
  });
  res.status(201).json(saved);
});

// Images & price-lists
apiRouter.get('/images', async (_req, res) => {
  res.json(await imageRepo.all());
});

apiRouter.delete('/images/:id', requireAdmin, async (req, res) => {
  const filename = await imageRepo.delete(Number(req.params.id));
  if (filename) {
    const filepath = path.join(config.uploadDir, filename);
    if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
  }
  res.json({ ok: true });
});

apiRouter.get('/price-lists', async (_req, res) => {
  res.json(await priceListRepo.all());
});

apiRouter.post('/price-lists', requireAdmin, async (req, res) => {
  const saved = await priceListRepo.save(req.body);
  res.status(201).json(saved);
});

apiRouter.put('/price-lists/:id', requireAdmin, async (req, res) => {
  const saved = await priceListRepo.save({ ...req.body, id: Number(req.params.id) });
  res.json(saved);
});

apiRouter.delete('/price-lists/:id', requireAdmin, async (req, res) => {
  await priceListRepo.delete(Number(req.params.id));
  res.json({ ok: true });
});

// AFIP
apiRouter.get('/afip/config', async (_req, res) => {
  const cfg = await afipConfigRepo.get();
  res.json(cfg ?? {});
});

apiRouter.put('/afip/config', requireAdmin, async (req, res) => {
  const saved = await afipConfigRepo.save(req.body);
  res.json(saved);
});

apiRouter.post('/afip/test', requireAdmin, async (_req, res) => {
  res.json(await afipService.testConnection());
});

apiRouter.post('/afip/test-credentials', requireAdmin, async (_req, res) => {
  res.json(await afipService.testConnectionWithCredentials());
});

apiRouter.post('/afip/cert-info', requireAdmin, async (req, res) => {
  const cert = typeof req.body?.cert === 'string' ? req.body.cert : undefined;
  res.json(await afipService.inspectCert(cert));
});

apiRouter.get('/afip/puntos-venta', requireAdmin, async (_req, res) => {
  try {
    const puntos = await afipService.getPointsOfSale();
    res.json(puntos);
  } catch (e) {
    res.status(422).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

apiRouter.post('/afip/autorizar/:invoiceId', requireAdmin, async (req, res) => {
  const invoice = await invoiceRepo.find(String(req.params.invoiceId));
  if (!invoice) {
    res.status(404).json({ error: 'Factura no encontrada' });
    return;
  }
  const clientId = invoice.clientId ?? null;
  let client = clientId ? await clientRepo.find(String(clientId)) : null;
  if (!client) client = { id: '', name: '', cuit: '', tax: 'Consumidor Final' };

  try {
    const afipData = await afipService.authorizeInvoice(invoice, client);
    const updated = await invoiceRepo.saveAfipData(String(req.params.invoiceId), afipData);
    res.json(updated);
  } catch (e) {
    res.status(422).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

// Generic CRUD for products, clients, orders, invoices, slides
const catalogEntities = ['products', 'clients', 'slides'];

for (const entity of ['products', 'clients', 'orders', 'invoices', 'slides'] as const) {
  const isCatalog = catalogEntities.includes(entity);
  const repo = {
    products: productRepo,
    clients: clientRepo,
    orders: orderRepo,
    invoices: invoiceRepo,
    slides: slideRepo,
  }[entity];

  apiRouter.get(`/${entity}`, async (_req, res) => {
    res.json(await repo.all());
  });

  apiRouter.put(`/${entity}`, async (req: AuthRequest, res) => {
    if (isCatalog && !req.user) {
      res.status(401).json({ error: 'No autorizado' });
      return;
    }

    if (isArrayPayload(req.body)) {
      if (entity === 'slides') await slideRepo.replaceAll(req.body as Slide[]);
      else if (entity === 'products') await productRepo.replaceAll(req.body as Product[]);
      else if (entity === 'clients') await clientRepo.replaceAll(req.body as Client[]);
      else if (entity === 'orders') await orderRepo.replaceAll(req.body as Order[]);
      else await invoiceRepo.replaceAll(req.body as Invoice[]);
      res.json({ ok: true });
      return;
    }

    let saved;
    if (entity === 'products') saved = await productRepo.upsert(req.body);
    else if (entity === 'clients') saved = await clientRepo.upsert(req.body);
    else if (entity === 'orders') saved = await orderRepo.upsert(req.body);
    else if (entity === 'invoices') saved = await invoiceRepo.upsert(req.body);
    else saved = await slideRepo.upsert(req.body);
    res.json(saved);
  });

  apiRouter.post(`/${entity}`, async (req: AuthRequest, res) => {
    if (isCatalog && !req.user) {
      res.status(401).json({ error: 'No autorizado' });
      return;
    }
    let saved;
    if (entity === 'products') saved = await productRepo.upsert(req.body);
    else if (entity === 'clients') saved = await clientRepo.upsert(req.body);
    else if (entity === 'orders') saved = await orderRepo.upsert(req.body);
    else if (entity === 'invoices') saved = await invoiceRepo.upsert(req.body);
    else saved = await slideRepo.upsert(req.body);
    res.status(201).json(saved);
  });

  apiRouter.put(`/${entity}/:id`, async (req: AuthRequest, res) => {
    if (isCatalog && !req.user) {
      res.status(401).json({ error: 'No autorizado' });
      return;
    }
    const body = { ...req.body, id: entity === 'slides' ? Number(req.params.id) : req.params.id };
    let saved;
    if (entity === 'products') saved = await productRepo.upsert(body);
    else if (entity === 'clients') saved = await clientRepo.upsert(body);
    else if (entity === 'orders') saved = await orderRepo.upsert(body);
    else if (entity === 'invoices') saved = await invoiceRepo.upsert(body);
    else saved = await slideRepo.upsert(body);
    res.json(saved);
  });

  apiRouter.delete(`/${entity}/:id`, async (req: AuthRequest, res) => {
    if (isCatalog && !req.user) {
      res.status(401).json({ error: 'No autorizado' });
      return;
    }
    if (entity === 'slides') await slideRepo.delete(Number(req.params.id));
    else if (entity === 'products') await productRepo.delete(String(req.params.id));
    else if (entity === 'clients') await clientRepo.delete(String(req.params.id));
    else if (entity === 'orders') await orderRepo.delete(String(req.params.id));
    else await invoiceRepo.delete(String(req.params.id));
    res.json({ ok: true });
  });
}

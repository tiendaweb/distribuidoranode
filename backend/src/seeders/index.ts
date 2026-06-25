import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { APP_CONFIG } from '@distribuidora/shared';
import {
  AppMetaModel,
  ProductModel,
  ClientModel,
  SlideModel,
  PriceListModel,
  UserModel,
  CounterModel,
} from '../models';
import {
  DEFAULT_PRODUCTS,
  DEFAULT_CLIENTS,
  DEFAULT_SLIDES,
  DEFAULT_PRICE_LISTS,
  REQUIRED_HISTORICAL_PRODUCT_IMAGES,
  defaults,
} from './defaultData';

export { defaults };

export async function isInstalled(): Promise<boolean> {
  const meta = await AppMetaModel.findOne();
  return meta?.installed === true;
}

export async function seedIfEmpty(): Promise<void> {
  const productCount = await ProductModel.countDocuments();
  if (productCount === 0) {
    await ProductModel.insertMany(
      DEFAULT_PRODUCTS.map((p) => ({ entityId: p.id, data: p as unknown as Record<string, unknown> }))
    );
  }

  const clientCount = await ClientModel.countDocuments();
  if (clientCount === 0) {
    await ClientModel.insertMany(
      DEFAULT_CLIENTS.map((c) => ({ entityId: c.id, data: c as unknown as Record<string, unknown> }))
    );
  }

  const slideCount = await SlideModel.countDocuments();
  if (slideCount === 0) {
    await SlideModel.insertMany(
      DEFAULT_SLIDES.map((s, i) => ({
        entityId: s.id ?? i + 1,
        data: s as unknown as Record<string, unknown>,
      }))
    );
    await CounterModel.findOneAndUpdate({ name: 'slide' }, { value: 3 }, { upsert: true });
  }

  const priceListCount = await PriceListModel.countDocuments();
  if (priceListCount === 0) {
    await PriceListModel.insertMany(
      DEFAULT_PRICE_LISTS.map((pl) => ({
        entityId: Number(pl.id),
        data: pl as unknown as Record<string, unknown>,
      }))
    );
    await CounterModel.findOneAndUpdate({ name: 'priceList' }, { value: 3 }, { upsert: true });
  }
}

export async function ensureDefaultUser(): Promise<void> {
  const existing = await UserModel.findOne({ email: APP_CONFIG.DEFAULT_ADMIN_EMAIL });
  if (existing) return;

  const hash = await bcrypt.hash(APP_CONFIG.DEFAULT_ADMIN_PASSWORD, 10);
  await UserModel.create({
    email: APP_CONFIG.DEFAULT_ADMIN_EMAIL,
    passwordHash: hash,
    name: 'Administrador',
  });
}

export async function verifyHistoricalSeed(): Promise<{
  ok: boolean;
  expected_count: number;
  missing_ids: string[];
  wrong_image_urls: { id: string; expected: string; actual: string }[];
}> {
  const products = await ProductModel.find();
  const imagesById: Record<string, string> = {};
  for (const p of products) {
    const data = p.data as { id?: string; img?: string };
    imagesById[String(data.id ?? p.entityId)] = String(data.img ?? '');
  }

  const missing: string[] = [];
  const wrongUrl: { id: string; expected: string; actual: string }[] = [];

  for (const [id, expectedUrl] of Object.entries(REQUIRED_HISTORICAL_PRODUCT_IMAGES)) {
    if (!(id in imagesById)) {
      missing.push(id);
      continue;
    }
    if (imagesById[id] !== expectedUrl) {
      wrongUrl.push({ id, expected: expectedUrl, actual: imagesById[id] });
    }
  }

  return {
    ok: missing.length === 0 && wrongUrl.length === 0,
    expected_count: Object.keys(REQUIRED_HISTORICAL_PRODUCT_IMAGES).length,
    missing_ids: missing,
    wrong_image_urls: wrongUrl,
  };
}

export async function markInstalled(): Promise<void> {
  await AppMetaModel.findOneAndUpdate(
    {},
    { installed: true, installedAt: new Date() },
    { upsert: true }
  );
}

export async function runInstall(force = false): Promise<{ ok: boolean; message: string }> {
  const installed = await isInstalled();
  if (installed && !force) {
    return { ok: false, message: 'La aplicación ya está instalada. Use --force para reinstalar.' };
  }

  if (force) {
    await Promise.all([
      ProductModel.deleteMany({}),
      ClientModel.deleteMany({}),
      SlideModel.deleteMany({}),
      PriceListModel.deleteMany({}),
      UserModel.deleteMany({}),
      AppMetaModel.deleteMany({}),
    ]);
  }

  await seedIfEmpty();
  const verification = await verifyHistoricalSeed();
  if (!verification.ok) {
    return {
      ok: false,
      message: `Verificación histórica falló: missing=${verification.missing_ids.join(',')}`,
    };
  }

  await ensureDefaultUser();
  await markInstalled();

  return {
    ok: true,
    message: `Instalación completada. ${verification.expected_count} productos verificados.`,
  };
}

export function generateId(): string {
  return crypto.randomBytes(8).toString('hex');
}

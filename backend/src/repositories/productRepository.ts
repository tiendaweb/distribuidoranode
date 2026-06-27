import type { Product } from '@distribuidora/shared';
import { ProductModel } from '../models';
import { mergeStringFields } from '../utils/merge';
import { generateId } from '../seeders';

function toProduct(doc: { entityId: string; data: Record<string, unknown> }): Product {
  return { ...(doc.data as unknown as Product), id: doc.entityId };
}

export class ProductRepository {
  async all(): Promise<Product[]> {
    const docs = await ProductModel.find().sort({ createdAt: -1 });
    return docs.map(toProduct);
  }

  async find(id: string): Promise<Product | null> {
    const doc = await ProductModel.findOne({ entityId: id });
    return doc ? toProduct(doc) : null;
  }

  async upsert(product: Product): Promise<Product> {
    let id = String(product.id ?? '');
    if (!id) {
      id = generateId();
      product = { ...product, id };
    }

    const existing = await ProductModel.findOne({ entityId: id });
    let data = product as unknown as Record<string, unknown>;
    if (existing) {
      data = mergeStringFields(existing.data, data);
    }

    await ProductModel.findOneAndUpdate(
      { entityId: id },
      { entityId: id, data },
      { upsert: true, new: true }
    );

    return data as unknown as Product;
  }

  async replaceAll(products: Product[]): Promise<void> {
    for (const product of products) {
      await this.upsert(product);
    }
  }

  async delete(id: string): Promise<void> {
    await ProductModel.deleteOne({ entityId: id });
  }
}

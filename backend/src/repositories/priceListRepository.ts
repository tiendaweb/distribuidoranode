import type { PriceList } from '@distribuidora/shared';
import { PriceListModel, getNextId } from '../models';

function toPriceList(doc: { entityId: number; data: Record<string, unknown> }): PriceList {
  const data = doc.data as unknown as PriceList;
  const overrides = data.overrides;
  return {
    ...data,
    id: doc.entityId,
    overrides: Array.isArray(overrides) ? {} : (overrides ?? {}),
  };
}

export class PriceListRepository {
  async all(): Promise<PriceList[]> {
    const docs = await PriceListModel.find().sort({ entityId: 1 });
    return docs.map(toPriceList);
  }

  async save(priceList: PriceList): Promise<PriceList> {
    let id = Number(priceList.id ?? 0);
    if (!id) {
      id = await getNextId('priceList');
    }

    const data = { ...priceList, id } as unknown as Record<string, unknown>;
    await PriceListModel.findOneAndUpdate(
      { entityId: id },
      { entityId: id, data },
      { upsert: true, new: true }
    );

    return data as unknown as PriceList;
  }

  async replaceAll(priceLists: PriceList[]): Promise<void> {
    for (const pl of priceLists) {
      await this.save(pl);
    }
  }

  async delete(id: number): Promise<void> {
    await PriceListModel.deleteOne({ entityId: id });
  }
}

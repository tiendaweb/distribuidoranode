import type { AfipConfig } from '@distribuidora/shared';
import { AfipConfigModel } from '../models';

export class AfipConfigRepository {
  async get(): Promise<AfipConfig | null> {
    const doc = await AfipConfigModel.findOne({ singleton: true });
    return doc ? (doc.data as AfipConfig) : null;
  }

  async save(config: AfipConfig): Promise<AfipConfig> {
    const doc = await AfipConfigModel.findOneAndUpdate(
      { singleton: true },
      { singleton: true, data: config },
      { upsert: true, new: true }
    );
    return doc.data as AfipConfig;
  }
}

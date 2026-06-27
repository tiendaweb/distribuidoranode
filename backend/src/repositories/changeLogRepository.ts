import type { ChangeLogEntry } from '@distribuidora/shared';
import { ChangeLogModel } from '../models';
import { generateId } from '../seeders';

function toEntry(doc: { entityId: string; data: Record<string, unknown> }): ChangeLogEntry {
  return { ...(doc.data as unknown as ChangeLogEntry), id: doc.entityId };
}

export class ChangeLogRepository {
  async all(): Promise<ChangeLogEntry[]> {
    const docs = await ChangeLogModel.find().sort({ createdAt: -1 });
    return docs.map(toEntry);
  }

  async upsert(entry: ChangeLogEntry): Promise<ChangeLogEntry> {
    let id = String(entry.id ?? '');
    if (!id) {
      id = generateId();
      entry = { ...entry, id };
    }

    const data = entry as unknown as Record<string, unknown>;
    await ChangeLogModel.findOneAndUpdate(
      { entityId: id },
      { entityId: id, data },
      { upsert: true, new: true }
    );

    return data as unknown as ChangeLogEntry;
  }

  async replaceAll(entries: ChangeLogEntry[]): Promise<void> {
    for (const entry of entries) {
      await this.upsert(entry);
    }
  }
}

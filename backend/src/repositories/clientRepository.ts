import type { Client } from '@distribuidora/shared';
import { ClientModel } from '../models';
import { mergeStringFields } from '../utils/merge';
import { generateId } from '../seeders';

function toClient(doc: { entityId: string; data: Record<string, unknown> }): Client {
  return { ...(doc.data as unknown as Client), id: doc.entityId };
}

export class ClientRepository {
  async all(): Promise<Client[]> {
    const docs = await ClientModel.find().sort({ createdAt: -1 });
    return docs.map(toClient);
  }

  async find(id: string): Promise<Client | null> {
    const doc = await ClientModel.findOne({ entityId: id });
    return doc ? toClient(doc) : null;
  }

  async exists(id: string): Promise<boolean> {
    const count = await ClientModel.countDocuments({ entityId: id });
    return count > 0;
  }

  async upsert(client: Client): Promise<Client> {
    let id = String(client.id ?? '');
    if (!id) {
      id = generateId();
      client = { ...client, id };
    }

    const existing = await ClientModel.findOne({ entityId: id });
    let data = client as unknown as Record<string, unknown>;
    if (existing) {
      data = mergeStringFields(existing.data, data);
    }

    await ClientModel.findOneAndUpdate(
      { entityId: id },
      { entityId: id, data },
      { upsert: true, new: true }
    );

    return data as unknown as Client;
  }

  async replaceAll(clients: Client[]): Promise<void> {
    for (const client of clients) {
      await this.upsert(client);
    }
  }

  async delete(id: string): Promise<void> {
    await ClientModel.deleteOne({ entityId: id });
  }
}
